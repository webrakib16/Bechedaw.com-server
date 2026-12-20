import crypto from "crypto";
import Stripe from "stripe";
import { createCheckoutSessionSchema, idParamSchema, verifySessionSchema, } from "../validation/payment.validation";
import { getCollection, toObjectId } from "../../../config/Database";
import { env } from "../../../config/env";
import { getParam, getQueryString } from "../../../utils/params";
import { errorResponse, notFoundResponse, successResponse } from "../../../utils/apiResponse";
function getStripeClient() {
    if (!env.STRIPE_SECRET_KEY)
        return null;
    return new Stripe(env.STRIPE_SECRET_KEY);
}
function generateTransactionId() {
    return `TXN-${Date.now()}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
}
function isOrderPaid(status) {
    return status === "paid" || status === "completed";
}
/**
 * Idempotently finalize a paid Stripe session:
 * updates/creates payment record, marks order paid + confirmed, marks listing sold.
 */
async function finalizePaidOrder(orderId, stripeSessionId, paymentIntentId, gatewayResponse) {
    const orderOid = toObjectId(orderId);
    if (!orderOid)
        return;
    const ordersCollection = getCollection("orders");
    const paymentsCollection = getCollection("payments");
    const listingsCollection = getCollection("listings");
    const order = await ordersCollection.findOne({ _id: orderOid });
    if (!order)
        return;
    // Idempotency guard: prevent duplicate payment processing
    if (isOrderPaid(order.paymentStatus)) {
        return;
    }
    const now = new Date();
    const existingPayment = await paymentsCollection.findOne({ orderId: orderOid });
    if (existingPayment) {
        if (existingPayment.status === "paid" || existingPayment.status === "completed") {
            return;
        }
        await paymentsCollection.updateOne({ _id: existingPayment._id }, {
            $set: {
                status: "paid",
                paymentIntentId,
                stripeSessionId,
                gatewayResponse,
                updatedAt: now,
            },
        });
    }
    else {
        await paymentsCollection.insertOne({
            orderId: orderOid,
            buyerId: order.buyerId,
            sellerId: order.sellerId,
            transactionId: generateTransactionId(),
            paymentIntentId,
            stripeSessionId,
            amount: order.amount,
            currency: order.currency || "bdt",
            method: "stripe",
            status: "paid",
            gatewayResponse,
            createdAt: now,
            updatedAt: now,
        });
    }
    await ordersCollection.updateOne({ _id: orderOid }, {
        $set: {
            paymentStatus: "paid",
            status: "confirmed",
            stripeSessionId,
            ...(paymentIntentId ? { stripePaymentIntentId: paymentIntentId } : {}),
            updatedAt: now,
        },
    });
    await listingsCollection.updateOne({ _id: order.listingId }, { $set: { status: "sold", updatedAt: now } });
}
/**
 * Create a Stripe Checkout Session using ONLY server-side DB order amount.
 */
export async function createCheckoutSession(req, res) {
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
        const ordersCollection = getCollection("orders");
        const order = await ordersCollection.findOne({ _id: orderOid });
        if (!order) {
            notFoundResponse(res, "Order not found");
            return;
        }
        if (order.buyerId.toString() !== buyerId && req.user?.role !== "admin") {
            errorResponse(res, "Not authorized to pay for this order", 403);
            return;
        }
        if (order.status === "cancelled" || order.status === "refunded") {
            errorResponse(res, "Cannot initiate payment for a cancelled or refunded order", 400);
            return;
        }
        if (isOrderPaid(order.paymentStatus)) {
            errorResponse(res, "This order has already been paid", 409);
            return;
        }
        const listingsCollection = getCollection("listings");
        const listing = await listingsCollection.findOne({ _id: order.listingId });
        const currency = (order.currency || "bdt").toLowerCase();
        const unitAmount = Math.round(order.amount * 100);
        const successUrl = result.data.successUrl ??
            `${env.FRONTEND_URL}/dashboard/user/orders/${order._id.toString()}?session_id={CHECKOUT_SESSION_ID}&payment=success`;
        const cancelUrl = result.data.cancelUrl ??
            `${env.FRONTEND_URL}/dashboard/user/orders/${order._id.toString()}?payment=cancelled`;
        const session = await stripe.checkout.sessions.create({
            mode: "payment",
            payment_method_types: ["card"],
            line_items: [
                {
                    price_data: {
                        currency,
                        unit_amount: unitAmount,
                        product_data: {
                            name: listing?.title ?? `Order #${order._id.toString()}`,
                            ...(listing?.images?.[0] ? { images: [listing.images[0]] } : {}),
                        },
                    },
                    quantity: 1,
                },
            ],
            metadata: {
                orderId: order._id.toString(),
                buyerId: order.buyerId.toString(),
                sellerId: order.sellerId.toString(),
            },
            success_url: successUrl,
            cancel_url: cancelUrl,
        });
        await ordersCollection.updateOne({ _id: orderOid }, {
            $set: {
                stripeSessionId: session.id,
                paymentStatus: "pending",
                updatedAt: new Date(),
            },
        });
        successResponse(res, { sessionId: session.id, url: session.url }, "Checkout session created", 201);
    }
    catch (error) {
        console.error("Create checkout session error:", error);
        errorResponse(res, "Failed to create payment session", 500);
    }
}
/**
 * Server-side verification of a Stripe Checkout Session.
 */
export async function verifyCheckoutSession(req, res) {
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
        if (session.payment_status !== "paid") {
            errorResponse(res, `Payment not completed (status: ${session.payment_status})`, 400);
            return;
        }
        const paymentIntentId = typeof session.payment_intent === "string"
            ? session.payment_intent
            : session.payment_intent?.id;
        await finalizePaidOrder(orderId, session.id, paymentIntentId, {
            id: session.id,
            payment_status: session.payment_status,
            amount_total: session.amount_total,
            currency: session.currency,
        });
        const ordersCollection = getCollection("orders");
        const orderOid = toObjectId(orderId);
        const updatedOrder = orderOid ? await ordersCollection.findOne({ _id: orderOid }) : null;
        successResponse(res, { verified: true, order: updatedOrder }, "Payment verified successfully");
    }
    catch (error) {
        console.error("Verify checkout session error:", error);
        errorResponse(res, "Payment verification failed", 500);
    }
}
/**
 * Stripe Webhook Handler (requires raw body + STRIPE_WEBHOOK_SECRET signature verification).
 */
export async function handleStripeWebhook(req, res) {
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
    let event;
    try {
        event = stripe.webhooks.constructEvent(req.body, signature, webhookSecret);
    }
    catch (err) {
        console.error("Stripe webhook signature verification failed:", err);
        res.status(400).json({ error: "Invalid webhook signature" });
        return;
    }
    try {
        if (event.type === "checkout.session.completed") {
            const session = event.data.object;
            const orderId = session.metadata?.orderId;
            if (orderId && session.payment_status === "paid") {
                const paymentIntentId = typeof session.payment_intent === "string"
                    ? session.payment_intent
                    : session.payment_intent?.id;
                await finalizePaidOrder(orderId, session.id, paymentIntentId, {
                    eventId: event.id,
                    type: event.type,
                    amount_total: session.amount_total,
                    currency: session.currency,
                });
            }
        }
        else if (event.type === "checkout.session.expired") {
            const session = event.data.object;
            const orderId = session.metadata?.orderId;
            const orderOid = toObjectId(orderId);
            if (orderOid) {
                const ordersCollection = getCollection("orders");
                await ordersCollection.updateOne({ _id: orderOid, paymentStatus: { $nin: ["paid", "completed"] } }, { $set: { paymentStatus: "failed", updatedAt: new Date() } });
            }
        }
        res.status(200).json({ received: true });
    }
    catch (err) {
        console.error("Stripe webhook processing error:", err);
        res.status(500).json({ error: "Webhook processing failed" });
    }
}
/**
 * Payment history scoped by role (buyer, seller, or admin).
 */
export async function getPayments(req, res) {
    try {
        const page = Math.max(1, Number(getQueryString(req.query.page) ?? 1));
        const limit = Math.min(100, Math.max(1, Number(getQueryString(req.query.limit) ?? 20)));
        const skip = (page - 1) * limit;
        const userOid = toObjectId(req.user?.id);
        if (!userOid) {
            errorResponse(res, "Unauthorized", 401);
            return;
        }
        const filter = {};
        if (req.user?.role !== "admin") {
            filter.$or = [{ buyerId: userOid }, { sellerId: userOid }];
        }
        const paymentsCollection = getCollection("payments");
        const [items, total] = await Promise.all([
            paymentsCollection
                .find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .toArray(),
            paymentsCollection.countDocuments(filter),
        ]);
        successResponse(res, {
            items,
            pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
        }, "Payments fetched successfully");
    }
    catch (error) {
        console.error("Get payments error:", error);
        errorResponse(res, "Internal server error", 500);
    }
}
export async function getPayment(req, res) {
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
        const paymentsCollection = getCollection("payments");
        const payment = await paymentsCollection.findOne({ _id: oid });
        if (!payment) {
            notFoundResponse(res, "Payment not found");
            return;
        }
        const userId = req.user?.id;
        const isAdmin = req.user?.role === "admin";
        const isOwner = payment.buyerId?.toString() === userId || payment.sellerId?.toString() === userId;
        if (!isAdmin && !isOwner) {
            errorResponse(res, "Not authorized to view this payment", 403);
            return;
        }
        successResponse(res, payment, "Payment fetched successfully");
    }
    catch (error) {
        console.error("Get payment error:", error);
        errorResponse(res, "Internal server error", 500);
    }
}
//# sourceMappingURL=Payment.controller.js.map