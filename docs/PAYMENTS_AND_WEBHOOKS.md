# Payments & Webhooks — Bechedaw.com Backend

Stripe is the only payment provider (SSLCommerz was removed).

## Environment Variables

- `STRIPE_SECRET_KEY` — server-side Stripe API key (required for checkout/verify/webhooks).
- `STRIPE_PUBLISHABLE_KEY` — optional client display/config.
- `STRIPE_WEBHOOK_SECRET` — signing secret for `POST /api/webhooks/stripe` (required for production webhook verification).
- `BACKEND_URL` — public server base URL for Stripe redirect callbacks (falls back from `BETTER_AUTH_URL`).
- `FRONTEND_URL` — allowed frontend origin used to build success/cancel redirect URLs.

## Status Model

Order status (`orders.status`):
`pending` → `confirmed`/`paid` → `shipped` → `delivered`, or `cancelled` / `refunded`.

Order payment status (`orders.paymentStatus`):
`unpaid` → `pending` → `paid`/`completed` → `failed` / `refunded`.

Payment record status (`payments.status`):
`pending` → `paid` / `completed` → `failed` / `refunded`.

Order status and payment status are stored and enforced separately.

## End-to-End Checkout Flow

1. **Create order** (`POST /api/orders`)
   - Requires auth; rejects self-purchase; rejects listings not `approved`/`active`.
   - Reuses existing pending unpaid/pending order for the same buyer + listing if present.
   - Amount always read from the listing in MongoDB (client amount ignored).
   - Deletes matching `cart_items` row; notifies the seller (`order-placed`).
2. **Create Stripe Checkout Session** (`POST /api/payments/checkout-session`)
   - Body: `{ orderId }` (buyer must own the order).
   - Rejects cancelled/refunded orders and unpaid/refunded states as appropriate.
   - Reuses an existing open Stripe Checkout session when valid; otherwise creates a new session with line item amount from DB (currency `bdt`, fallback `usd` where required by Stripe account).
   - Persists `stripeSessionId` on the order (sparse unique index).
   - Returns session URL/id for redirect.
3. **Stripe redirect callback** (`GET /api/payments/stripe/callback`)
   - Stripe redirects browser with `session_id`; server retrieves the session from Stripe and verifies:
     - `payment_status === "paid"`
     - order exists and is not cancelled/refunded
     - amount total matches order amount in minor units
     - currency matches order currency
   - Finalizes payment idempotently and redirects to the client order page with `payment=success` or `payment=failed`.
4. **Verify session** (`POST /api/payments/verify-session`)
   - Client order detail page calls this with `session_id` after redirect.
   - Same server-side Stripe retrieval + validation + idempotent finalize; returns updated order/payment status.
5. **Webhook** (`POST /api/webhooks/stripe`)
   - Mounted with `express.raw({ type: "application/json" })` before `express.json()` in `src/app.ts`.
   - Verifies `stripe-signature` with `STRIPE_WEBHOOK_SECRET`; rejects missing/invalid signature or missing secret.
   - Handles:
     - `checkout.session.completed` / `checkout.session.async_payment_succeeded` → verify paid status/amount/currency → finalize idempotently.
     - `checkout.session.expired` / `checkout.session.async_payment_failed` → mark payment failed only if not already paid/refunded.
   - Responds quickly; notification/log failures don't crash webhook processing.
   - Refund/chargeback handling is performed through the admin refund flow (`PATCH /api/orders/:id/cancel` on a paid order), which syncs order, payment and listing state.

## Idempotent Finalization

`finalizePaidOrder(orderId, stripeSessionId, paymentIntentId, gatewayResponse)`:

1. Rejects cancelled/refunded orders.
2. Returns `{ ok: true, alreadyPaid: true }` if already paid/completed.
3. Atomically claims the order with `findOneAndUpdate` filtering `paymentStatus: { $in: ["unpaid", "pending"] }` → sets `paymentStatus: "paid"`, `status: "confirmed"` (or paid), `stripePaymentIntentId`, `updatedAt`.
4. If the atomic claim loses (another callback/webhook won), returns `alreadyPaid: true` instead of double-processing.
5. Upserts a single payment document keyed by unique `orderId` with a unique `transactionId` (prevents duplicates) and status `paid`/`completed`.
6. Marks listing `sold`.
7. On first-time claim only (`alreadyPaid: false`), emits notifications:
   - buyer → `payment-successful`
   - seller → `payment-received`
8. Returns `{ ok: true, alreadyPaid: false }`.

This makes duplicate callback + verify + webhook calls safe: only one successful payment record, one sold transition, and one set of payment notifications.

## Refunds, Cancellation & Failed Payments

- **Cancel order** (`PATCH /api/orders/:id/cancel`, buyer or admin, not shipped/delivered):
  - Unpaid → `status: "cancelled"`, payment record updated to `failed` if applicable.
  - Paid → `status: "refunded"`, `paymentStatus: "refunded"`, payment record updated to `refunded`.
  - Marks listing `sold` → `approved` so it becomes available again (when paid).
  - Emits `order-cancelled` notifications to seller (and buyer when admin acted).
- **Admin refund** uses the same cancel endpoint from the admin orders UI for paid orders.
- **Failed payments** (`markPaymentFailed`) update only orders not already paid/refunded, marking payment failed and payment record failed.
- Webhook amount/currency/paid-status mismatches call `markPaymentFailed` (except already paid/refunded orders, which are never downgraded).

## Notifications from Payments

- Buyer: payment successful notification with order link and amount.
- Seller: payment received notification with sales link and amount.
- Payment finalization notifications are emitted only on the first successful claim.

## Server-Side Protections Checklist

- Final amount and currency come from MongoDB order/listing, never client body.
- Cancelled/invalid orders cannot initiate checkout or be finalized.
- Stripe session payment status, amount, and currency are re-verified server-side in callback/verify/webhook.
- Duplicate successful payments are prevented by atomic order claim + unique `payments.orderId` + unique `payments.transactionId`.
- Webhook signature verification requires raw body; route ordering is preserved in `src/app.ts`.
- Missing `STRIPE_SECRET_KEY` returns a clear configuration error rather than faking payments.

## Local Testing

1. Add test keys to server `.env`:
   ```env
   STRIPE_SECRET_KEY=sk_test_...
   STRIPE_PUBLISHABLE_KEY=pk_test_...
   STRIPE_WEBHOOK_SECRET=whsec_...
   ```
2. Forward webhooks during development:
   ```bash
   stripe listen --forward-to localhost:5000/api/webhooks/stripe
   ```
   Put the printed `whsec_...` into `STRIPE_WEBHOOK_SECRET` and restart the server.
3. Test card: `4242 4242 4242 4242`, any future expiry/CVC/postal code.
4. Verify both success flow (`/api/payments/stripe/callback` + `verify-session`) and webhook delivery.
5. Without a real webhook secret, the redirect callback + verify-session flow still verifies the session directly with Stripe for local/demo checkout.

## Client Receipt

Paid orders on the client can generate and download a real PDF receipt (`client/src/lib/receipt.ts`, PDF 1.4, Helvetica) showing receipt number, order ID, date, item, seller, statuses, shipping address and amount. It is a local client-side document generated from verified order data; it is not an official Stripe invoice.
