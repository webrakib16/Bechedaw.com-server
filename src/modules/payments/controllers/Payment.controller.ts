import { Request, Response } from "express";
import crypto from "crypto";
import Stripe from "stripe";
import {
  createCheckoutSessionSchema,
  idParamSchema,
  verifySessionSchema,
} from "../validation/payment.validation.js";
import type { IPayment } from "../Models/Payment.js";
import type { IOrder } from "../../orders/Models/Order.js";
import type { IListing } from "../../listings/Models/Listing.js";
import { getCollection, toObjectId } from "../../../config/Database.js";
import { env } from "../../../config/env.js";
import { getParam, getQueryString } from "../../../utils/params.js";
import { errorResponse, notFoundResponse, successResponse } from "../../../utils/apiResponse.js";
import { createNotification } from "../../notifications/services/Notification.service.js";
import { getOrderLinkForUser } from "../../../utils/orderLinks.js";

function getStripeClient(): Stripe | null {
  if (!env.STRIPE_SECRET_KEY) return null;
  return new Stripe(env.STRIPE_SECRET_KEY);
}

function getBackendBaseUrl(): string {
  return env.BETTER_AUTH_URL.replace(/\/api(?:\/auth)?\/?$/, "").replace(/\/$/, "");
}

function generateTransactionId(): string {
  return `TXN-${Date.now()}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
}

function isOrderPaid(status: IOrder["paymentStatus"]): boolean {
  return status === "paid" || status === "completed";
}

function isOrderCancelledOrRefunded(order: Pick<IOrder, "status">): boolean {
  return order.status === "cancelled" || order.status === "refunded";
}

/**
 * Serialize checkout-session creation per order so concurrent requests cannot
 * create two open Stripe sessions (and thus two charges) for the same order.
 */
const checkoutLocks = new Map<string, Promise<unknown>>();
async function withOrderLock<T>(orderId: string, task: () => Promise<T>): Promise<T> {
  const previous = checkoutLocks.get(orderId) ?? Promise.resolve();
  const current = previous.catch(() => undefined).then(task);
  checkoutLocks.set(orderId, current);
  try {
    return await current;
  } finally {
    if (checkoutLocks.get(orderId) === current) {
      checkoutLocks.delete(orderId);
    }
  }
}

/**
 * Verify that the Stripe session amount/currency matches the server-side order.
 * Never trusts client-supplied amounts.
 */
function validateSessionAgainstOrder(
  order: IOrder,
  session: Stripe.Checkout.Session
): string | null {
  const expectedAmount = Math.round(order.amount * 100);
  if (typeof session.amount_total === "number" && session.amount_total !== expectedAmount) {
    return "Payment amount does not match the order total";
  }
  const expectedCurrency = (order.currency || "bdt").toLowerCase();
  if (session.currency && session.currency.toLowerCase() !== expectedCurrency) {
    return "Payment currency does not match the order";
  }
  return null;
}

type FinalizeResult =
  | { ok: true; alreadyPaid: boolean }
  | { ok: false; status: number; message: string };

/**
 * Idempotently finalize a verified paid Stripe session:
 * atomically transitions the order to paid + confirmed, upserts the single
 * payment record (unique transactionId), and marks the listing sold.
 */
async function finalizePaidOrder(
  orderId: string,
  stripeSessionId: string,
  paymentIntentId: string | undefined,
  gatewayResponse: Record<string, unknown>
): Promise<FinalizeResult> {
  const orderOid = toObjectId(orderId);
  if (!orderOid) {
    return { ok: false, status: 400, message: "Invalid order ID" };
  }

  const ordersCollection = getCollection<IOrder>("orders");
  const paymentsCollection = getCollection<IPayment>("payments");
  const listingsCollection = getCollection<IListing>("listings");

  const order = await ordersCollection.findOne({ _id: orderOid });
  if (!order) {
    return { ok: false, status: 404, message: "Order not found" };
  }

  // Idempotency guard: a paid order is never processed twice.
  if (isOrderPaid(order.paymentStatus)) {
    return { ok: true, alreadyPaid: true };
  }

  if (isOrderCancelledOrRefunded(order)) {
    return {
      ok: false,
      status: 400,
      message: "Cannot process payment for a cancelled or refunded order",
    };
  }

  const now = new Date();

  // Atomic claim: only one callback/webhook can move the order to paid.
  const claimed = await ordersCollection.findOneAndUpdate(
    {
      _id: orderOid,
      paymentStatus: { $nin: ["paid", "completed"] },
      status: { $nin: ["cancelled", "refunded"] },
    },
    {
      $set: {
        paymentStatus: "paid",
        status: "confirmed",
        stripeSessionId,
        ...(paymentIntentId ? { stripePaymentIntentId: paymentIntentId } : {}),
        updatedAt: now,
      },
    },
    { returnDocument: "before" }
  );

  if (!claimed) {
    const latest = await ordersCollection.findOne({ _id: orderOid });
    if (latest && isOrderPaid(latest.paymentStatus)) {
      return { ok: true, alreadyPaid: true };
    }
    return {
      ok: false,
      status: 400,
      message: "Order cannot be paid in its current state",
    };
  }

  // One payment document per order (unique orderId index). The transaction ID
  // is generated once on insert and kept across retries of the same payment.
  await paymentsCollection.updateOne(
    { orderId: orderOid },
    {
      $set: {
        status: "paid",
        paymentIntentId,
        stripeSessionId,
        gatewayResponse,
        amount: order.amount,
        currency: (order.currency || "bdt").toLowerCase(),
        buyerId: order.buyerId,
        sellerId: order.sellerId,
        method: "stripe",
        updatedAt: now,
      },
      $setOnInsert: {
        orderId: orderOid,
        transactionId: generateTransactionId(),
        createdAt: now,
      },
    },
    { upsert: true }
  );

  await listingsCollection.updateOne(
    { _id: order.listingId },
    { $set: { status: "sold", updatedAt: now } }
  );

  const paidListing = await listingsCollection.findOne(
    { _id: order.listingId },
    { projection: { title: 1 } }
  );
  const listingTitle = paidListing?.title ?? "your order";
  const formattedAmount = `BDT ${order.amount.toLocaleString("en-US")}`;

  await createNotification({
    recipientId: order.buyerId,
    type: "payment-successful",
    title: "Payment successful",
    message: `Your payment of ${formattedAmount} for "${listingTitle}" was successful. The seller will prepare your order for shipping.`,
    link: await getOrderLinkForUser(order.buyerId, orderOid),
    metadata: {
      orderId: orderOid.toString(),
      stripeSessionId,
      amount: order.amount,
    },
  });

  await createNotification({
    recipientId: order.sellerId,
    type: "payment-received",
    title: "Payment received",
    message: `The buyer paid ${formattedAmount} for "${listingTitle}". You can now ship the item.`,
    link: "/dashboard/seller/sales",
    metadata: {
      orderId: orderOid.toString(),
      stripeSessionId,
      amount: order.amount,
    },
  });

  return { ok: true, alreadyPaid: false };
}

/**
 * Mark an order/payment as failed only if it has not already been paid or refunded.
 */
async function markPaymentFailed(orderId: string, stripeSessionId?: string): Promise<void> {
  const orderOid = toObjectId(orderId);
  if (!orderOid) return;

  const now = new Date();
  const ordersCollection = getCollection<IOrder>("orders");
  const paymentsCollection = getCollection<IPayment>("payments");

  await ordersCollection.updateOne(
    { _id: orderOid, paymentStatus: { $nin: ["paid", "completed", "refunded"] } },
    { $set: { paymentStatus: "failed", updatedAt: now } }
  );

  await paymentsCollection.updateOne(
    { orderId: orderOid, status: { $nin: ["paid", "completed", "refunded"] } },
    {
      $set: {
        status: "failed",
        ...(stripeSessionId ? { stripeSessionId } : {}),
        updatedAt: now,
      },
    }
  );
}

/**
 * Create (or reuse) a Stripe Checkout Session using ONLY the server-side DB
 * order amount. A single open session is kept per order so the buyer cannot
 * start two payable sessions for the same order.
 */
export async function createCheckoutSession(req: Request, res: Response): Promise<void> {
  try {
    const stripe = getStripeClient();
    if (!stripe) {
      errorResponse(res, "Stripe payment gateway is not configured on the server", 503);
      return;
    }

    const result = createCheckoutSessionSchema.safeParse(req.body);
    if (!result.success) {
      errorResponse(res, "Validation failed", 400, result.error.flatten().fieldErrors);
      return;
    }

    const buyerId = req.user?.id;
    const orderOid = toObjectId(result.data.orderId);
    if (!orderOid) {
      errorResponse(res, "Invalid order ID format", 400);
      return;
    }

    const ordersCollection = getCollection<IOrder>("orders");
    const initialOrder = await ordersCollection.findOne({ _id: orderOid });
    if (!initialOrder) {
      notFoundResponse(res, "Order not found");
      return;
    }

    if (initialOrder.buyerId.toString() !== buyerId && req.user?.role !== "admin") {
      errorResponse(res, "Not authorized to pay for this order", 403);
      return;
    }

    const orderIdStr = initialOrder._id!.toString();

    await withOrderLock(orderIdStr, async () => {
      // Re-read inside the lock so we act on the latest order state.
      const order = await ordersCollection.findOne({ _id: orderOid });
      if (!order) {
        notFoundResponse(res, "Order not found");
        return;
      }

      if (isOrderCancelledOrRefunded(order)) {
        errorResponse(res, "Cannot initiate payment for a cancelled or refunded order", 400);
        return;
      }

      if (order.status === "shipped" || order.status === "delivered") {
        errorResponse(res, "Cannot initiate payment for an order that is already processed", 400);
        return;
      }

      if (isOrderPaid(order.paymentStatus)) {
        errorResponse(res, "This order has already been paid", 409);
        return;
      }

      const listingsCollection = getCollection<IListing>("listings");
      const listing = await listingsCollection.findOne({ _id: order.listingId });
      if (!listing) {
        errorResponse(res, "The listing for this order no longer exists", 400);
        return;
      }
      if (listing.status !== "approved" && listing.status !== "active") {
        errorResponse(res, "This listing is no longer available for purchase", 400);
        return;
      }

      const now = new Date();

      // Reuse an existing open Stripe session for this order when present.
      if (order.stripeSessionId) {
        try {
          const existingSession = await stripe.checkout.sessions.retrieve(order.stripeSessionId);
          if (existingSession.status === "open" && existingSession.url) {
            if (order.paymentStatus !== "pending") {
              await ordersCollection.updateOne(
                { _id: orderOid },
                { $set: { paymentStatus: "pending", updatedAt: now } }
              );
            }
            successResponse(
              res,
              { sessionId: existingSession.id, url: existingSession.url },
              "Checkout session ready",
              200
            );
            return;
          }
        } catch (sessionError) {
          console.warn("Could not retrieve previous Stripe session:", sessionError);
        }
      }

      const currency = (order.currency || "bdt").toLowerCase();
      const unitAmount = Math.round(order.amount * 100);
      const frontendBase = env.FRONTEND_URL.replace(/\/$/, "");
      const backendBase = getBackendBaseUrl();

      const role = req.user?.role;
      const returnPath =
        role === "seller"
          ? `/dashboard/seller/purchases/${orderIdStr}`
          : role === "admin"
            ? "/dashboard/admin/orders"
            : `/dashboard/user/orders/${orderIdStr}`;
      const cancelPath =
        role === "seller"
          ? "/dashboard/seller/purchases"
          : role === "admin"
            ? "/dashboard/admin/orders"
            : `/dashboard/user/orders/${orderIdStr}`;

      // Stripe redirects to the backend callback route; the backend verifies
      // the session server-side before redirecting to the frontend.
      const successUrl = `${backendBase}/api/payments/stripe/callback?session_id={CHECKOUT_SESSION_ID}`;
      const cancelUrl = `${frontendBase}${cancelPath}?payment=cancelled`;

      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        payment_method_types: ["card"],
        line_items: [
          {
            price_data: {
              currency,
              unit_amount: unitAmount,
              product_data: {
                name: listing.title ?? `Order #${orderIdStr}`,
                ...(listing.images?.[0] ? { images: [listing.images[0]] } : {}),
              },
            },
            quantity: 1,
          },
        ],
        metadata: {
          orderId: orderIdStr,
          buyerId: order.buyerId.toString(),
          sellerId: order.sellerId.toString(),
          returnPath,
        },
        success_url: successUrl,
        cancel_url: cancelUrl,
      });

      await ordersCollection.updateOne(
        { _id: orderOid },
        {
          $set: {
            stripeSessionId: session.id,
            paymentStatus: "pending",
            updatedAt: now,
          },
        }
      );

      // Track the pending payment attempt with a unique transaction ID.
      try {
        await getCollection<IPayment>("payments").updateOne(
          { orderId: orderOid, status: { $nin: ["paid", "completed"] } },
          {
            $set: {
              status: "pending",
              stripeSessionId: session.id,
              amount: order.amount,
              currency,
              buyerId: order.buyerId,
              sellerId: order.sellerId,
              method: "stripe",
              updatedAt: now,
            },
            $unset: { paymentIntentId: "" },
            $setOnInsert: {
              orderId: orderOid,
              transactionId: generateTransactionId(),
              createdAt: now,
            },
          },
          { upsert: true }
        );
      } catch (paymentError) {
        if (
          paymentError instanceof Error &&
          "code" in paymentError &&
          (paymentError as { code?: number }).code === 11000
        ) {
          await stripe.checkout.sessions.expire(session.id).catch(() => undefined);
          errorResponse(res, "This order has already been paid", 409);
          return;
        }
        throw paymentError;
      }

      successResponse(
        res,
        { sessionId: session.id, url: session.url },
        "Checkout session created",
        201
      );
    });
  } catch (error) {
    console.error("Create checkout session error:", error);
    if (!res.headersSent) {
      errorResponse(res, "Failed to create payment session", 500);
    }
  }
}

/**
 * Server-side verification of a Stripe Checkout Session.
 */
export async function verifyCheckoutSession(req: Request, res: Response): Promise<void> {
  try {
    const stripe = getStripeClient();
    if (!stripe) {
      errorResponse(res, "Stripe payment gateway is not configured on the server", 503);
      return;
    }

    const result = verifySessionSchema.safeParse(req.body);
    if (!result.success) {
      errorResponse(res, "Validation failed", 400, result.error.flatten().fieldErrors);
      return;
    }

    const session = await stripe.checkout.sessions.retrieve(result.data.sessionId);
    const orderId = session.metadata?.orderId;
    if (!orderId) {
      errorResponse(res, "Invalid session metadata", 400);
      return;
    }

    const ordersCollection = getCollection<IOrder>("orders");
    const orderOid = toObjectId(orderId);
    if (!orderOid) {
      errorResponse(res, "Invalid session metadata", 400);
      return;
    }
    const order = await ordersCollection.findOne({ _id: orderOid });
    if (!order) {
      notFoundResponse(res, "Order not found");
      return;
    }
    if (order.buyerId.toString() !== req.user?.id && req.user?.role !== "admin") {
      errorResponse(res, "Not authorized to verify this payment", 403);
      return;
    }

    if (session.status === "expired") {
      await markPaymentFailed(orderId, session.id);
    }

    if (session.payment_status !== "paid") {
      errorResponse(res, `Payment not completed (status: ${session.payment_status})`, 400);
      return;
    }

    if (session.status !== "complete") {
      errorResponse(res, `Checkout session is not complete (status: ${session.status})`, 400);
      return;
    }

    const mismatch = validateSessionAgainstOrder(order, session);
    if (mismatch) {
      console.error("Stripe session verification mismatch:", mismatch, orderId);
      errorResponse(res, mismatch, 400);
      return;
    }

    const paymentIntentId =
      typeof session.payment_intent === "string"
        ? session.payment_intent
        : session.payment_intent?.id;

    const finalized = await finalizePaidOrder(orderId, session.id, paymentIntentId, {
      verifiedVia: "verify-session",
      id: session.id,
      payment_status: session.payment_status,
      amount_total: session.amount_total,
      currency: session.currency,
    });

    if (!finalized.ok) {
      errorResponse(res, finalized.message, finalized.status);
      return;
    }

    const updatedOrder = await ordersCollection.findOne({ _id: orderOid });

    successResponse(res, { verified: true, order: updatedOrder }, "Payment verified successfully");
  } catch (error) {
    console.error("Verify checkout session error:", error);
    errorResponse(res, "Payment verification failed", 500);
  }
}

/**
 * Backend callback route that Stripe redirects to after checkout.
 * Verifies the session server-side, finalizes the order, then redirects to
 * the role-appropriate frontend page with the verification result.
 */
export async function stripeCheckoutCallback(req: Request, res: Response): Promise<void> {
  const frontendBase = env.FRONTEND_URL.replace(/\/$/, "");
  let redirectPath = "/dashboard/user/orders";
  const buildRedirect = (params: string) =>
    `${frontendBase}${redirectPath}?${params}`;

  try {
    const stripe = getStripeClient();
    const sessionId = getQueryString(req.query.session_id);
    if (!stripe || !sessionId) {
      res.redirect(buildRedirect("payment=failed"));
      return;
    }

    const session = await stripe.checkout.sessions.retrieve(sessionId);
    const metadataPath = session.metadata?.returnPath;
    if (
      metadataPath &&
      metadataPath.startsWith("/") &&
      !metadataPath.startsWith("//") &&
      metadataPath.startsWith("/dashboard/")
    ) {
      redirectPath = metadataPath;
    }

    const orderId = session.metadata?.orderId;
    const orderOid = toObjectId(orderId);
    if (!orderId || !orderOid) {
      res.redirect(buildRedirect("payment=failed"));
      return;
    }

    const ordersCollection = getCollection<IOrder>("orders");
    const order = await ordersCollection.findOne({ _id: orderOid });
    if (!order) {
      res.redirect(buildRedirect("payment=failed"));
      return;
    }

    if (session.status === "expired") {
      await markPaymentFailed(orderId, session.id);
      res.redirect(buildRedirect("payment=failed"));
      return;
    }

    if (session.status !== "complete" || session.payment_status !== "paid") {
      res.redirect(buildRedirect("payment=failed"));
      return;
    }

    const mismatch = validateSessionAgainstOrder(order, session);
    if (mismatch) {
      console.error("Stripe callback verification mismatch:", mismatch, orderId);
      res.redirect(buildRedirect("payment=failed"));
      return;
    }

    const paymentIntentId =
      typeof session.payment_intent === "string"
        ? session.payment_intent
        : session.payment_intent?.id;

    const finalized = await finalizePaidOrder(orderId, session.id, paymentIntentId, {
      verifiedVia: "stripe-callback",
      id: session.id,
      payment_status: session.payment_status,
      amount_total: session.amount_total,
      currency: session.currency,
    });

    if (!finalized.ok) {
      console.error("Stripe callback could not finalize order:", finalized.message, orderId);
      res.redirect(buildRedirect("payment=failed"));
      return;
    }

    res.redirect(
      buildRedirect(
        `session_id=${encodeURIComponent(session.id)}&payment=success`
      )
    );
  } catch (error) {
    console.error("Stripe callback error:", error);
    res.redirect(buildRedirect("payment=failed"));
  }
}

/**
 * Stripe Webhook Handler (requires raw body + STRIPE_WEBHOOK_SECRET signature verification).
 */
export async function handleStripeWebhook(req: Request, res: Response): Promise<void> {
  const stripe = getStripeClient();
  const webhookSecret = env.STRIPE_WEBHOOK_SECRET;

  if (!stripe || !webhookSecret) {
    res.status(503).json({ error: "Stripe webhook not configured" });
    return;
  }

  const signature = req.headers["stripe-signature"];
  if (!signature || typeof signature !== "string") {
    res.status(400).json({ error: "Missing stripe-signature header" });
    return;
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(req.body as Buffer, signature, webhookSecret);
  } catch (err) {
    console.error("Stripe webhook signature verification failed:", err);
    res.status(400).json({ error: "Invalid webhook signature" });
    return;
  }

  try {
    if (
      event.type === "checkout.session.completed" ||
      event.type === "checkout.session.async_payment_succeeded"
    ) {
      const session = event.data.object as Stripe.Checkout.Session;
      const orderId = session.metadata?.orderId;
      if (orderId && session.payment_status === "paid") {
        const orderOid = toObjectId(orderId);
        const order = orderOid
          ? await getCollection<IOrder>("orders").findOne({ _id: orderOid })
          : null;
        if (order) {
          const mismatch = validateSessionAgainstOrder(order, session);
          if (mismatch) {
            console.error("Stripe webhook verification mismatch:", mismatch, orderId);
            await markPaymentFailed(orderId, session.id);
          } else {
            const paymentIntentId =
              typeof session.payment_intent === "string"
                ? session.payment_intent
                : session.payment_intent?.id;
            const finalized = await finalizePaidOrder(orderId, session.id, paymentIntentId, {
              verifiedVia: "webhook",
              eventId: event.id,
              type: event.type,
              amount_total: session.amount_total,
              currency: session.currency,
            });
            if (!finalized.ok) {
              console.error("Stripe webhook finalize failed:", finalized.message, orderId);
            }
          }
        }
      }
    } else if (
      event.type === "checkout.session.expired" ||
      event.type === "checkout.session.async_payment_failed"
    ) {
      const session = event.data.object as Stripe.Checkout.Session;
      const orderId = session.metadata?.orderId;
      if (orderId) {
        await markPaymentFailed(orderId, session.id);
      }
    }

    res.status(200).json({ received: true });
  } catch (err) {
    console.error("Stripe webhook processing error:", err);
    res.status(500).json({ error: "Webhook processing failed" });
  }
}

/**
 * Payment history scoped by role (buyer, seller, or admin).
 */
export async function getPayments(req: Request, res: Response): Promise<void> {
  try {
    const page = Math.max(1, Number(getQueryString(req.query.page) ?? 1));
    const limit = Math.min(100, Math.max(1, Number(getQueryString(req.query.limit) ?? 20)));
    const skip = (page - 1) * limit;

    const userOid = toObjectId(req.user?.id);
    if (!userOid) {
      errorResponse(res, "Unauthorized", 401);
      return;
    }

    const filter: Record<string, unknown> = {};
    if (req.user?.role !== "admin") {
      filter.$or = [{ buyerId: userOid }, { sellerId: userOid }];
    }

    const paymentsCollection = getCollection<IPayment>("payments");
    const [items, total] = await Promise.all([
      paymentsCollection
        .find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .toArray(),
      paymentsCollection.countDocuments(filter),
    ]);

    successResponse(
      res,
      {
        items,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      },
      "Payments fetched successfully"
    );
  } catch (error) {
    console.error("Get payments error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function getPayment(req: Request, res: Response): Promise<void> {
  try {
    const id = getParam(req.params.id);
    const parsed = idParamSchema.safeParse({ id });
    if (!parsed.success) {
      errorResponse(res, "Invalid payment ID format", 400, parsed.error.flatten());
      return;
    }

    const oid = toObjectId(id);
    if (!oid) {
      errorResponse(res, "Invalid payment ID format", 400);
      return;
    }

    const paymentsCollection = getCollection<IPayment>("payments");
    const payment = await paymentsCollection.findOne({ _id: oid });
    if (!payment) {
      notFoundResponse(res, "Payment not found");
      return;
    }

    const userId = req.user?.id;
    const isAdmin = req.user?.role === "admin";
    const isOwner =
      payment.buyerId?.toString() === userId || payment.sellerId?.toString() === userId;

    if (!isAdmin && !isOwner) {
      errorResponse(res, "Not authorized to view this payment", 403);
      return;
    }

    successResponse(res, payment, "Payment fetched successfully");
  } catch (error) {
    console.error("Get payment error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}
