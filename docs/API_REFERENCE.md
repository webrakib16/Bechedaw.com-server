# API Reference — Bechedaw.com Backend

Base URL: `http://localhost:5000/api` (production: `https://<server>/api`)

## Response Envelope

```json
{ "success": true, "message": "Success", "data": {}, "error": null }
```

Errors return `success: false` with `message` and optional `error`/`details`. HTTP status codes: `200/201`, `400` validation, `401` unauthenticated, `403` forbidden/banned/unapproved seller, `404`, `409` conflict, `429` rate limit, `500`.

Auth header: `Authorization: Bearer <jwt>` (received from `/auth/login` or `/auth/register`). Better Auth session cookies are also accepted/set.

## Health
- `GET /api/health` → `{ success: true, status: "ok", timestamp }`
- `GET /health` → health + uptime/environment

## Auth (`/api/auth`)
- `POST /login` `{ email, password }` → `{ token, user }`
- `POST /register` `{ name, email, password, role: "user"|"seller", ... }` → `{ token, user }` (seller starts pending)
- `POST /seller-application` (auth) → submit seller application
- Native Better Auth routes at `/api/auth/*`: `/get-session`, `/token`, `/jwks`, Google OAuth start/callback

## Users (`/api/users`)
- `GET /me` (auth) → current user (hydrated from DB)
- `PATCH /me` (auth) → update profile fields (`name`, `phone`, `address`, `profileImage`/`avatar`, etc.)
- `GET /me/seller-application` (auth) → latest application or `null`
- `POST /me/seller-application` (auth) → `{ businessName, businessDescription, businessAddress?, businessPhone?, nidOrDocument? }` creates pending application + updates user status
- `GET /sellers/:id` (public) → public seller profile, active listings, rating stats, reviews, response stats
- Admin:
  - `GET /?page=&limit=&sort=&order=&role=&status=&search=` → paginated users (no passwordHash)
  - `GET /seller-applications?status=&page=&limit=` → applications with user lookup
  - `PATCH /:id/approve-seller` → role seller, approved, notification
  - `PATCH /:id/reject-seller` `{ reason? }` → role user, rejected, notification; admins protected
  - `PATCH /:id/promote-seller` → same as approval
  - `PATCH /:id/ban` `{ isBanned | banned? }` → ban/unban
  - `PATCH /:id/role` `{ role }` → update role

## Categories (`/api/categories`)
- `GET /?page=&limit=&isActive=` public list
- `GET /:id` public detail
- `POST /`, `PATCH /:id`, `DELETE /:id` admin only; delete blocked when listings reference the category

## Listings (`/api/listings`)
- `GET /` public (optional auth lets admins filter statuses). Query: `search`, `category`/`categoryId` (id or slug), `condition`, `minPrice`, `maxPrice`, `location`, `featured`, `status`, `sort` (`newest`, `price_asc`, `price_desc`, `popular`), `page`, `limit`
- `GET /featured` public featured approved/active listings
- `GET /seller/me?status=&page=&limit=` (approved seller/admin) own listings
- `GET /:id/insights` (auth) similar listings, more from seller, related categories, price insight, verified reviews, review eligibility, seller feedback
- `GET /:id` (auth) listing detail with seller/category info (increments views)
- `POST /` (approved seller/admin) create pending listing; validates images, price, category, etc.
- `PATCH /:id` (owner/admin) update; seller edits reset status `pending`; price drop alerts wishlisted users
- `DELETE /:id` (owner/admin) deletes or archives when orders exist
- `PATCH /:id/promote` (owner approved seller/admin) `{ isFeatured?: boolean }` (default true) — promoter max 3 active featured listings per seller; only approved/active listings can be promoted
- Admin: `PATCH /:id/approve`, `PATCH /:id/reject` `{ reason? }`, `PATCH /:id/feature` `{ isFeatured }` (notifications emitted)

## Orders (`/api/orders`) — all auth
- `POST /` `{ listingId, shippingAddress: { name, phone, address, city, state, postalCode, country }, notes? }` → creates or returns existing pending unpaid order; confirms seller notification
- `GET /?type=buyer|seller&page=&limit=&status=` → role-scoped list
- `GET /:id` → buyer/seller/admin only
- `PATCH /:id/ship` (seller/admin, paid order) → shipped + buyer notification
- `PATCH /:id/deliver` (buyer/seller/admin, shipped order) → delivered + relevant notifications
- `PATCH /:id/cancel` (buyer/admin, not shipped/delivered) → cancelled (unpaid) or refunded (paid) + payment sync + listing reopen + notifications

## Payments (`/api/payments`)
- `POST /checkout-session` (auth, buyer owns order) `{ orderId }` → creates/reuses Stripe Checkout session URL
- `POST /verify-session` (auth) `{ sessionId }` → server verifies Stripe session, validates amount/currency, finalizes idempotently
- `GET /stripe/callback` → Stripe redirect endpoint; verifies and redirects to client with `payment=success|failed`
- `GET /?page=&limit=&role/scope` → payment history scoped by role
- `GET /:id` → single payment detail with ownership check
- Webhook: `POST /api/webhooks/stripe` raw body, signature verified, events `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.expired`, `checkout.session.async_payment_failed`

## Reviews (`/api/reviews`)
- `GET /?page=&limit=&listingId=&sellerId=` (auth) list
- `GET /me` (auth) reviewer's own reviews
- `GET /listing/:id` (auth) reviews for listing
- `POST /` (auth) `{ orderId, rating, comment }` — order must be buyer's, delivered, paid; one per order (unique index)
- `DELETE /:id` admin only

## Favorites (`/api/favorites`) — auth
- `GET /?page=&limit=` → populated wishlist
- `POST /toggle` `{ listingId }` → `{ favorited: true|false }`

## Cart (`/api/cart`) — auth
- `GET /` → items + summary
- `POST /` `{ listingId, quantity? }` → add/update
- `DELETE /:listingId` → remove item
- `DELETE /` → clear cart

## Inquiries (`/api/inquiries`) — auth
- `POST /` `{ listingId, question }` → buyer asks listing question
- `GET /listing/:id` → buyer sees own open questions + all answered questions; seller sees all on own listing
- `PATCH /:id/reply` `{ reply }` → seller replies on own listing

## Reports (`/api/reports`)
- `POST /` (auth) `{ listingId, reason, details? }` → report listing
- `GET /?status=&page=&limit=` admin list
- `PATCH /:id` admin `{ status, adminNote? }` → resolve/dismiss/review

## Notifications (`/api/notifications`) — auth
- `GET /?page=&limit=&unread=` → `{ items, unreadCount, pagination }`
- `PATCH /:id/read` → mark own notification read
- `PATCH /read-all` → `{ modifiedCount }`

## AI (`/api/ai`)
- `POST /chat` (optional auth) `{ message, conversationHistory? }` → `{ reply, suggestedListings, categories, listedBy: "keyword-match" | "popular-fallback" }`; requires `GEMINI_API_KEY`

## Admin Analytics (`/api/admin`)
- `GET /analytics` admin — aggregation pipelines for platform/user/listing/order/revenue/category/top seller stats
- `GET /seller-analytics` approved seller (or admin) — own listings/orders/revenue/trends
- `GET /user-analytics` auth — own orders/spend/wishlist/recent activity

## Testimonials (`/api/testimonials`)
- `GET /` public approved testimonials
- `POST /` auth `{ content, rating }`
- `PATCH /:id` admin `{ isApproved?, isFeatured? }`
- `DELETE /:id` admin

## Quick Test

```bash
curl http://localhost:5000/api/health

# Login demo admin
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@bechedaw.com","password":"Demo@1234"}'

# Notifications (use token from login response)
curl http://localhost:5000/api/notifications \
  -H "Authorization: Bearer <token>"
```
