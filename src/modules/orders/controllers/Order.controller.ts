import { Request, Response } from "express";
import { ObjectId, type Filter, type WithId } from "mongodb";
import { orderCreateSchema, idParamSchema } from "../validation/order.validation.js";
import type { IOrder } from "../Models/Order.js";
import type { IListing } from "../../listings/Models/Listing.js";
import type { IPayment } from "../../payments/Models/Payment.js";
import type { IUser } from "../../users/Models/User.js";
import { getCollection, toObjectId } from "../../../config/Database.js";
import { getParam, getQueryString } from "../../../utils/params.js";
import { errorResponse, notFoundResponse, successResponse } from "../../../utils/apiResponse.js";
import { createNotification } from "../../notifications/services/Notification.service.js";
import { getOrderLinkForUser } from "../../../utils/orderLinks.js";

type ListingRef = Pick<IListing, "_id" | "title" | "images" | "price" | "description" | "status">;
type UserRef = Pick<IUser, "_id" | "name" | "avatar" | "profileImage" | "email" | "phone">;

type PopulatedOrder = Omit<WithId<IOrder>, "listingId" | "buyerId" | "sellerId"> & {
  listingId: ListingRef | ObjectId;
  buyerId: UserRef | ObjectId;
  sellerId: UserRef | ObjectId;
};

function isOrderPaid(status: IOrder["paymentStatus"]): boolean {
  return status === "paid" || status === "completed";
}

async function populateOrders(orders: WithId<IOrder>[]): Promise<PopulatedOrder[]> {
  const listingsCollection = getCollection<IListing>("listings");
  const usersCollection = getCollection<IUser>("users");

  const listingIds = [...new Set(orders.map((order) => order.listingId.toString()))].map(
    (id) => new ObjectId(id)
  );
  const userIds = [
    ...new Set(
      orders.flatMap((order) => [order.buyerId.toString(), order.sellerId.toString()])
    ),
  ].map((id) => new ObjectId(id));

  const [listingDocs, userDocs] = await Promise.all([
    listingIds.length > 0
      ? listingsCollection
          .find(
            { _id: { $in: listingIds } },
            { projection: { title: 1, images: 1, price: 1, description: 1, status: 1 } }
          )
          .toArray()
      : Promise.resolve([]),
    userIds.length > 0
      ? usersCollection
          .find(
            { _id: { $in: userIds } },
            { projection: { name: 1, avatar: 1, profileImage: 1, email: 1, phone: 1 } }
          )
          .toArray()
      : Promise.resolve([]),
  ]);

  const listingMap = new Map(listingDocs.map((doc) => [doc._id.toString(), doc]));
  const userMap = new Map(userDocs.map((doc) => [doc._id.toString(), doc]));

  return orders.map((order) => ({
    ...order,
    listingId: listingMap.get(order.listingId.toString()) ?? order.listingId,
    buyerId: userMap.get(order.buyerId.toString()) ?? order.buyerId,
    sellerId: userMap.get(order.sellerId.toString()) ?? order.sellerId,
  }));
}

export async function createOrder(req: Request, res: Response): Promise<void> {
  try {
    const result = orderCreateSchema.safeParse(req.body);
    if (!result.success) {
      errorResponse(res, "Validation failed", 400, result.error.flatten().fieldErrors);
      return;
    }

    const buyerId = toObjectId(req.user?.id);
    if (!buyerId) {
      errorResponse(res, "Unauthorized", 401);
      return;
    }

    const { listingId, shippingAddress, notes } = result.data;
    const listingOid = toObjectId(listingId);
    if (!listingOid) {
      errorResponse(res, "Invalid listing ID format", 400);
      return;
    }

    const listingsCollection = getCollection<IListing>("listings");
    const ordersCollection = getCollection<IOrder>("orders");

    const listing = await listingsCollection.findOne({ _id: listingOid });
    if (!listing) {
      notFoundResponse(res, "Listing not found");
      return;
    }

    if (listing.status !== "approved" && listing.status !== "active") {
      errorResponse(res, "Listing is not available for purchase", 400);
      return;
    }

    if (listing.sellerId.toString() === buyerId.toString()) {
      errorResponse(res, "Cannot purchase your own listing", 400);
      return;
    }

    // Prevent duplicate pending orders by same buyer for same listing
    const existingPending = await ordersCollection.findOne({
      listingId: listingOid,
      buyerId,
      status: "pending",
      paymentStatus: { $in: ["unpaid", "pending"] },
    });
    if (existingPending) {
      const populatedExisting = await populateOrders([existingPending]);
      successResponse(res, populatedExisting[0], "Existing pending order found");
      return;
    }

    // Never trust frontend price — always use database listing price
    const now = new Date();
    const insertResult = await ordersCollection.insertOne({
      listingId: listingOid,
      buyerId,
      sellerId: listing.sellerId,
      amount: listing.price,
      currency: "bdt",
      status: "pending",
      paymentStatus: "unpaid",
      shippingAddress,
      notes,
      createdAt: now,
      updatedAt: now,
    });

    const created = await ordersCollection.findOne({ _id: insertResult.insertedId });
    if (!created) {
      errorResponse(res, "Internal server error", 500);
      return;
    }

    const populated = await populateOrders([created]);
    try {
      await getCollection("cart_items").deleteOne({
        userId: buyerId,
        listingId: listingOid,
      });
    } catch (cartError) {
      console.error("Failed to remove ordered item from cart:", cartError);
    }

    await createNotification({
      recipientId: listing.sellerId,
      type: "order-placed",
      title: "New order received",
      message: `A buyer placed an order for "${listing.title}". Review it from your sales page.`,
      link: "/dashboard/seller/sales",
      metadata: { orderId: created._id.toString(), listingId: listingOid.toString() },
    });

    successResponse(res, populated[0], "Order created successfully", 201);
  } catch (error) {
    console.error("Create order error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function getOrders(req: Request, res: Response): Promise<void> {
  try {
    const page = Math.max(1, Number(getQueryString(req.query.page) ?? 1));
    const limit = Math.min(100, Math.max(1, Number(getQueryString(req.query.limit) ?? 20)));
    const sortOrder = getQueryString(req.query.order) === "asc" ? 1 : -1;
    const type = getQueryString(req.query.type) ?? "buyer";
    const status = getQueryString(req.query.status);
    const paymentStatus = getQueryString(req.query.paymentStatus);
    const skip = (page - 1) * limit;

    const userOid = toObjectId(req.user?.id);
    if (!userOid) {
      errorResponse(res, "Unauthorized", 401);
      return;
    }

    const filter: Filter<IOrder> = {};
    if (type === "all" && req.user?.role === "admin") {
      // Admin viewing all orders
    } else if (type === "seller") {
      filter.sellerId = userOid;
    } else {
      filter.buyerId = userOid;
    }

    if (status) {
      filter.status = status as IOrder["status"];
    }
    if (paymentStatus) {
      filter.paymentStatus = paymentStatus as IOrder["paymentStatus"];
    }

    const ordersCollection = getCollection<IOrder>("orders");
    const [docs, total] = await Promise.all([
      ordersCollection
        .find(filter)
        .sort({ createdAt: sortOrder })
        .skip(skip)
        .limit(limit)
        .toArray(),
      ordersCollection.countDocuments(filter),
    ]);

    const populated = await populateOrders(docs);

    successResponse(
      res,
      {
        items: populated,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
      "Orders fetched successfully"
    );
  } catch (error) {
    console.error("Get orders error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function getOrder(req: Request, res: Response): Promise<void> {
  try {
    const id = getParam(req.params.id);
    const result = idParamSchema.safeParse({ id });
    if (!result.success) {
      errorResponse(res, "Invalid order ID format", 400, result.error.flatten());
      return;
    }

    const oid = toObjectId(id);
    if (!oid) {
      errorResponse(res, "Invalid order ID format", 400);
      return;
    }

    const ordersCollection = getCollection<IOrder>("orders");
    const order = await ordersCollection.findOne({ _id: oid });
    if (!order) {
      notFoundResponse(res, "Order not found");
      return;
    }

    const userId = req.user?.id;
    const isBuyer = order.buyerId.toString() === userId;
    const isSeller = order.sellerId.toString() === userId;
    const isAdmin = req.user?.role === "admin";

    if (!isBuyer && !isSeller && !isAdmin) {
      errorResponse(res, "Not authorized to view this order", 403);
      return;
    }

    const populated = await populateOrders([order]);
    successResponse(res, populated[0], "Order fetched successfully");
  } catch (error) {
    console.error("Get order error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function shipOrder(req: Request, res: Response): Promise<void> {
  try {
    const id = getParam(req.params.id);
    const result = idParamSchema.safeParse({ id });
    if (!result.success) {
      errorResponse(res, "Invalid order ID format", 400, result.error.flatten());
      return;
    }

    const oid = toObjectId(id);
    if (!oid) {
      errorResponse(res, "Invalid order ID format", 400);
      return;
    }

    const ordersCollection = getCollection<IOrder>("orders");
    const order = await ordersCollection.findOne({ _id: oid });
    if (!order) {
      notFoundResponse(res, "Order not found");
      return;
    }

    const isSeller = order.sellerId.toString() === req.user?.id;
    const isAdmin = req.user?.role === "admin";
    if (!isSeller && !isAdmin) {
      errorResponse(res, "Only the seller or admin can ship this order", 403);
      return;
    }

    if (!isOrderPaid(order.paymentStatus)) {
      errorResponse(res, "Order must be paid before shipping", 400);
      return;
    }

    if (order.status === "cancelled" || order.status === "refunded") {
      errorResponse(res, "Cannot ship a cancelled or refunded order", 400);
      return;
    }

    const updated = await ordersCollection.findOneAndUpdate(
      { _id: oid },
      { $set: { status: "shipped", updatedAt: new Date() } },
      { returnDocument: "after" }
    );

    if (updated && order.buyerId.toString() !== req.user?.id) {
      const listing = await getCollection<IListing>("listings").findOne(
        { _id: order.listingId },
        { projection: { title: 1 } }
      );
      const title = listing?.title ?? "your item";
      await createNotification({
        recipientId: order.buyerId,
        type: "order-shipped",
        title: "Order shipped",
        message: `Your order for "${title}" has been shipped. Mark it delivered once you receive it.`,
        link: await getOrderLinkForUser(order.buyerId, oid),
        metadata: { orderId: oid.toString() },
      });
    }

    successResponse(res, updated, "Order marked as shipped");
  } catch (error) {
    console.error("Ship order error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function deliverOrder(req: Request, res: Response): Promise<void> {
  try {
    const id = getParam(req.params.id);
    const result = idParamSchema.safeParse({ id });
    if (!result.success) {
      errorResponse(res, "Invalid order ID format", 400, result.error.flatten());
      return;
    }

    const oid = toObjectId(id);
    if (!oid) {
      errorResponse(res, "Invalid order ID format", 400);
      return;
    }

    const ordersCollection = getCollection<IOrder>("orders");
    const order = await ordersCollection.findOne({ _id: oid });
    if (!order) {
      notFoundResponse(res, "Order not found");
      return;
    }

    // Sellers can also act as buyers on items they purchased
    const isBuyer = order.buyerId.toString() === req.user?.id;
    const isSeller = order.sellerId.toString() === req.user?.id;
    const isAdmin = req.user?.role === "admin";
    if (!isBuyer && !isSeller && !isAdmin) {
      errorResponse(res, "Not authorized to update this order", 403);
      return;
    }

    if (order.status !== "shipped") {
      errorResponse(res, "Order must be shipped before marking as delivered", 400);
      return;
    }

    const updated = await ordersCollection.findOneAndUpdate(
      { _id: oid },
      { $set: { status: "delivered", updatedAt: new Date() } },
      { returnDocument: "after" }
    );

    if (updated) {
      const listing = await getCollection<IListing>("listings").findOne(
        { _id: order.listingId },
        { projection: { title: 1 } }
      );
      const title = listing?.title ?? "your item";
      const actorId = req.user?.id;
      const buyerId = order.buyerId.toString();
      const sellerId = order.sellerId.toString();

      if (actorId === buyerId) {
        await createNotification({
          recipientId: order.sellerId,
          type: "order-delivered",
          title: "Order marked delivered",
          message: `The buyer confirmed delivery of "${title}".`,
          link: "/dashboard/seller/sales",
          metadata: { orderId: oid.toString() },
        });
      } else {
        await createNotification({
          recipientId: order.buyerId,
          type: "order-delivered",
          title: "Order delivered",
          message: `Your order for "${title}" was marked as delivered. You can now leave a review.`,
          link: await getOrderLinkForUser(order.buyerId, oid),
          metadata: { orderId: oid.toString() },
        });
        if (actorId !== sellerId) {
          await createNotification({
            recipientId: order.sellerId,
            type: "order-delivered",
            title: "Order marked delivered",
            message: `Order for "${title}" was marked as delivered by an admin.`,
            link: "/dashboard/seller/sales",
            metadata: { orderId: oid.toString() },
          });
        }
      }
    }

    successResponse(res, updated, "Order marked as delivered");
  } catch (error) {
    console.error("Deliver order error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function cancelOrder(req: Request, res: Response): Promise<void> {
  try {
    const id = getParam(req.params.id);
    const oid = toObjectId(id);
    if (!oid) {
      errorResponse(res, "Invalid order ID format", 400);
      return;
    }

    const ordersCollection = getCollection<IOrder>("orders");
    const order = await ordersCollection.findOne({ _id: oid });
    if (!order) {
      notFoundResponse(res, "Order not found");
      return;
    }

    const isBuyer = order.buyerId.toString() === req.user?.id;
    const isAdmin = req.user?.role === "admin";
    if (!isBuyer && !isAdmin) {
      errorResponse(res, "Not authorized to cancel this order", 403);
      return;
    }

    if (order.status === "shipped" || order.status === "delivered") {
      errorResponse(res, "Cannot cancel a shipped or delivered order", 400);
      return;
    }

    const paid = isOrderPaid(order.paymentStatus);
    const now = new Date();
    const updated = await ordersCollection.findOneAndUpdate(
      { _id: oid, status: { $nin: ["shipped", "delivered"] } },
      {
        $set: {
          status: paid ? "refunded" : "cancelled",
          ...(paid ? { paymentStatus: "refunded" } : {}),
          updatedAt: now,
        },
      },
      { returnDocument: "after" }
    );

    if (!updated) {
      errorResponse(res, "Order can no longer be cancelled", 400);
      return;
    }

    // Keep the payment record status in sync with the order lifecycle.
    const paymentsCollection = getCollection<IPayment>("payments");
    await paymentsCollection.updateOne(
      { orderId: order._id, status: { $ne: "refunded" } },
      { $set: { status: paid ? "refunded" : "failed", updatedAt: now } }
    );

    // Re-open listing if it was marked sold
    if (paid) {
      const listingsCollection = getCollection<IListing>("listings");
      await listingsCollection.updateOne(
        { _id: order.listingId, status: "sold" },
        { $set: { status: "approved", updatedAt: now } }
      );
    }

    const listing = await getCollection<IListing>("listings").findOne(
      { _id: order.listingId },
      { projection: { title: 1 } }
    );
    const title = listing?.title ?? "an item";
    const actorId = req.user?.id;
    const buyerId = order.buyerId.toString();

    await createNotification({
      recipientId: order.sellerId,
      type: "order-cancelled",
      title: paid ? "Order refunded" : "Order cancelled",
      message: paid
        ? `The paid order for "${title}" was refunded and the listing is available again.`
        : `The order for "${title}" was cancelled by the buyer.`,
      link: "/dashboard/seller/sales",
      metadata: { orderId: oid.toString(), refunded: paid },
    });

    if (actorId !== buyerId) {
      await createNotification({
        recipientId: order.buyerId,
        type: "order-cancelled",
        title: paid ? "Order refunded" : "Order cancelled",
        message: paid
          ? `Your paid order for "${title}" was cancelled and marked refunded.`
          : `Your order for "${title}" was cancelled by an admin.`,
        link: await getOrderLinkForUser(order.buyerId, oid),
        metadata: { orderId: oid.toString(), refunded: paid },
      });
    }

    successResponse(res, updated, "Order cancelled successfully");
  } catch (error) {
    console.error("Cancel order error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}
