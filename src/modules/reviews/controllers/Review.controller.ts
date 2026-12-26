import { Request, Response } from "express";
import { ObjectId, type WithId } from "mongodb";
import { reviewCreateSchema, idParamSchema } from "../validation/review.validation.js";
import type { IReview } from "../Models/Review.js";
import type { IUser } from "../../users/Models/User.js";
import type { IOrder } from "../../orders/Models/Order.js";
import { getCollection, toObjectId } from "../../../config/Database.js";
import { getParam, getQueryString } from "../../../utils/params.js";
import { errorResponse, notFoundResponse, successResponse } from "../../../utils/apiResponse.js";

async function populateReview(review: WithId<IReview>) {
  const usersCollection = getCollection<IUser>("users");
  const userId = toObjectId(review.reviewerId ?? review.userId);
  const user = userId
    ? await usersCollection.findOne(
        { _id: userId },
        { projection: { name: 1, avatar: 1, profileImage: 1 } }
      )
    : null;

  return {
    ...review,
    verifiedPurchase: true,
    reviewer: user
      ? {
          name: user.name,
          avatar: user.avatar ?? user.profileImage,
        }
      : undefined,
  };
}

export async function createReview(req: Request, res: Response): Promise<void> {
  try {
    const result = reviewCreateSchema.safeParse(req.body);
    if (!result.success) {
      errorResponse(res, "Validation failed", 400, result.error.flatten().fieldErrors);
      return;
    }

    const userOid = toObjectId(req.user?.id);
    if (!userOid) {
      errorResponse(res, "Unauthorized", 401);
      return;
    }

    const orderOid = toObjectId(result.data.orderId);
    if (!orderOid) {
      errorResponse(res, "Invalid order ID format", 400);
      return;
    }

    const ordersCollection = getCollection<IOrder>("orders");
    const order = await ordersCollection.findOne({ _id: orderOid });
    if (!order) {
      notFoundResponse(res, "Order not found");
      return;
    }

    if (order.buyerId.toString() !== userOid.toString()) {
      errorResponse(res, "You can only review your own orders", 403);
      return;
    }

    // PDF rule: Reviews are allowed only for delivered orders
    if (order.status !== "delivered") {
      errorResponse(res, "You can only review delivered orders", 400);
      return;
    }

    // Only paid (or completed) orders can leave a verified review
    if (order.paymentStatus !== "paid" && order.paymentStatus !== "completed") {
      errorResponse(res, "You can only review paid orders", 400);
      return;
    }

    // PDF rule: Prevent duplicate reviews for the same order
    const reviewsCollection = getCollection<IReview>("reviews");
    const existingReview = await reviewsCollection.findOne({ orderId: orderOid });
    if (existingReview) {
      errorResponse(res, "You have already reviewed this order", 409);
      return;
    }

    const text = (result.data.comment ?? result.data.content ?? "").trim();
    const now = new Date();
    let insertResult: { insertedId: ObjectId };
    try {
      insertResult = await reviewsCollection.insertOne({
        orderId: orderOid,
        listingId: order.listingId,
        reviewerId: userOid,
        buyerId: userOid,
        sellerId: order.sellerId,
        userId: userOid,
        rating: result.data.rating,
        comment: text,
        content: text,
        createdAt: now,
        updatedAt: now,
      });
    } catch (insertError) {
      // Unique index on reviews.orderId catches concurrent duplicate submissions.
      if (
        typeof insertError === "object" &&
        insertError !== null &&
        "code" in insertError &&
        (insertError as { code?: unknown }).code === 11000
      ) {
        errorResponse(res, "You have already reviewed this order", 409);
        return;
      }
      throw insertError;
    }

    const created = await reviewsCollection.findOne({ _id: insertResult.insertedId });
    if (!created) {
      errorResponse(res, "Internal server error", 500);
      return;
    }

    const populated = await populateReview(created);
    successResponse(res, populated, "Review submitted successfully", 201);
  } catch (error) {
    console.error("Create review error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function getReviews(req: Request, res: Response): Promise<void> {
  try {
    const page = Math.max(1, Number(getQueryString(req.query.page) ?? 1));
    const limit = Math.min(100, Math.max(1, Number(getQueryString(req.query.limit) ?? 20)));
    const skip = (page - 1) * limit;

    const reviewsCollection = getCollection<IReview>("reviews");
    const [docs, total] = await Promise.all([
      reviewsCollection.find({}).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray(),
      reviewsCollection.countDocuments({}),
    ]);

    const items = await Promise.all(docs.map(populateReview));
    successResponse(
      res,
      {
        items,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      },
      "Reviews fetched successfully"
    );
  } catch (error) {
    console.error("Get reviews error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function getMyReviews(req: Request, res: Response): Promise<void> {
  try {
    const userOid = toObjectId(req.user?.id);
    if (!userOid) {
      errorResponse(res, "Unauthorized", 401);
      return;
    }

    const reviewsCollection = getCollection<IReview>("reviews");
    const docs = await reviewsCollection
      .find({ $or: [{ reviewerId: userOid }, { userId: userOid }] })
      .sort({ createdAt: -1 })
      .toArray();

    successResponse(res, docs, "Your reviews fetched successfully");
  } catch (error) {
    console.error("Get my reviews error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function getListingReviews(req: Request, res: Response): Promise<void> {
  try {
    const id = getParam(req.params.id);
    const parsed = idParamSchema.safeParse({ id });
    if (!parsed.success) {
      errorResponse(res, "Invalid listing ID format", 400, parsed.error.flatten());
      return;
    }

    const listingOid = toObjectId(id);
    if (!listingOid) {
      errorResponse(res, "Invalid listing ID format", 400);
      return;
    }

    const page = Math.max(1, Number(getQueryString(req.query.page) ?? 1));
    const limit = Math.min(50, Math.max(1, Number(getQueryString(req.query.limit) ?? 10)));
    const skip = (page - 1) * limit;

    const reviewsCollection = getCollection<IReview>("reviews");
    const [docs, total] = await Promise.all([
      reviewsCollection
        .find({ listingId: listingOid })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .toArray(),
      reviewsCollection.countDocuments({ listingId: listingOid }),
    ]);

    const items = await Promise.all(docs.map(populateReview));
    successResponse(
      res,
      {
        items,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      },
      "Listing reviews fetched successfully"
    );
  } catch (error) {
    console.error("Get listing reviews error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function deleteReview(req: Request, res: Response): Promise<void> {
  try {
    const id = getParam(req.params.id);
    const oid = toObjectId(id);
    if (!oid) {
      errorResponse(res, "Invalid review ID format", 400);
      return;
    }

    const reviewsCollection = getCollection<IReview>("reviews");
    const deleted = await reviewsCollection.findOneAndDelete({ _id: oid });
    if (!deleted) {
      notFoundResponse(res, "Review not found");
      return;
    }

    successResponse(res, { id }, "Review deleted successfully");
  } catch (error) {
    console.error("Delete review error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}
