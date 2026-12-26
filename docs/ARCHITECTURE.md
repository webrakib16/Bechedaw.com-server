# Architecture — Bechedaw.com Backend

## Style

Feature-based modular monolith:
- Express 5 + TypeScript, ESM (`"type": "module"`).
- MongoDB Native Driver only (`mongodb`), no Mongoose.
- Zod validation at controller boundaries.
- One folder per business module under `src/modules/<module>/` containing routes, controllers, Models (TS interfaces), and validation.
- Shared infrastructure in `src/config`, `src/middleware`, `src/routes`, `src/utils`.

## Directory Map

```text
src/
  config/
    Database.ts        MongoDB connection, getCollection<T>(), toObjectId()
    env.ts             Zod-validated environment config
    auth.ts            Better Auth + MongoDB adapter + JWT plugin
    jwt.ts             JWKS JWT verification for Bearer tokens
    indexes.ts         setupIndexes() for all collections
  middleware/
    auth.middleware.ts requireAuth, requireRole, requireSellerApproved, optionalAuth
    error.middleware.ts global error handler
  modules/
    admin/             aggregation analytics for admin/seller/user dashboards
    ai/                Gemini assistant grounded in DB listings/categories
    auth/              /auth login/register wrappers + Better Auth fallback
    cart/              cart_items CRUD
    categories/        category CRUD + delete guard
    favorites/         wishlist toggle/list
    inquiries/         listing Q&A (create/list/reply)
    listings/          listing CRUD, moderation, promotion, insights, search
    notifications/     notifications collection model, helper and API
    orders/            order creation/list/detail/ship/deliver/cancel
    payments/          Stripe checkout/callback/verify/webhook/history
    reports/           listing reports (user create, admin review)
    reviews/           verified reviews + admin moderation
    testimonials/      homepage testimonials
    users/             profile, sellerApplications, admin user management
  routes/
    index.ts           mounts all feature modules under /api
    webhooks.ts        Stripe webhook router (raw body)
  utils/
    apiResponse.ts     successResponse/errorResponse/notFoundResponse envelope
    params.ts          Express 5 param/query helpers
    orderLinks.ts      role-aware dashboard order-detail links for notifications
  app.ts               middleware stack, route mounting, error handler
  index.ts             startup / graceful shutdown
```

## Request Lifecycle

1. `helmet`, CORS (`FRONTEND_URL` with credentials), compression, morgan.
2. `/api/webhooks` is mounted with `express.raw({ type: "application/json" })` **before** `express.json()` so Stripe signature verification receives the exact raw body.
3. JSON/urlencoded parsing (10 MB limit), `cookieParser`.
4. Rate limiter on `/api` (200 requests / 15 minutes).
5. Feature router; Better Auth fallback at `/api/auth` for native endpoints (`/get-session`, `/token`, `/jwks`, OAuth).
6. Protected handlers run `requireAuth` → optional role/approval guards → controller Zod validation → MongoDB operations → standardized response `{ success, message, data, error }`.
7. 404 handler and global error handler.

## Authentication Flow (summary)

- `requireAuth` / `optionalAuth` verify the Bearer JWT through `verifyJwtToken` (JWKS), then rehydrate the user from the `users` collection by `_id` (or email fallback) on every request.
- Role, `isSellerApproved`, `sellerStatus`, `sellerApplicationStatus`, and `isBanned` always reflect current DB state.
- Banned users receive `403`; missing users / invalid tokens receive `401`.
- `requireSellerApproved` allows admins and approved sellers only.

See `docs/AUTH_AND_SECURITY.md` for full detail.

## Listing & Marketplace Rules

- Creating a listing requires role `seller` (or admin) and `isSellerApproved`; new listings start `pending` and are only publicly visible after admin approval (`approved`/`active`).
- Seller edits reset status to `pending`; admin edits keep status.
- Deletion archives (`status: "archived"`) when the listing has order history, otherwise removes the record.
- Public listing grids use backend query filters: keyword regex on title/description, category id/slug, condition, price range, location, featured, sort and pagination.
- `GET /listings/:id/insights` returns similar products, more from seller, related categories, price insight, verified reviews and review eligibility.
- Seller promotion (`PATCH /listings/:id/promote`) toggles `isFeatured` for an owned approved/active listing, capped at 3 active featured listings per seller. Admins can promote any listing via the admin feature route.

## Orders, Payments, Reviews

- Order creation reads listing price from MongoDB, blocks self-purchase and duplicate pending orders for the same buyer/listing, and removes the listing from the buyer's cart.
- Payment status is stored separately from order status. Stripe finalization is atomic and idempotent; see `docs/PAYMENTS_AND_WEBHOOKS.md`.
- Reviews require a delivered, paid order owned by the buyer; a unique index on `reviews.orderId` prevents duplicates.

## Notifications Architecture

- `src/modules/notifications/Models/Notification.ts` defines `INotification`.
- `services/Notification.service.ts` provides `createNotification` and `createNotificationsForRecipients`; failures are logged and never fail the triggering business operation.
- `controllers/Notification.controller.ts` serves:
  - `GET /api/notifications?page=&limit=` → `{ items, unreadCount, pagination }`
  - `PATCH /api/notifications/:id/read` → only own notifications
  - `PATCH /api/notifications/read-all`
- Event hooks live in domain controllers:
  - `listings`: approval/rejection, seller price-drop to wishlisted users (excluding seller)
  - `users`: seller application approval/rejection, rejected role normalization
  - `orders`: order placed (to seller), shipped, delivered, cancelled/refunded
  - `payments`: first-time paid finalization → buyer + seller notifications
- `utils/orderLinks.ts` chooses `/dashboard/user/orders/:id`, `/dashboard/seller/purchases/:id`, or admin orders based on recipient role.
- Client dashboard header polls notifications and renders unread badge + mark-read actions.

## Analytics

`src/modules/admin/Controllers/admin.controller.ts` uses MongoDB aggregation pipelines (`$match`, `$group`, `$lookup`, `$unwind`, `$project`, `$sort`) to compute:
- admin: platform stats, listing status distribution, monthly order/revenue/listing trends, popular categories, seller application trends, top sellers
- seller: seller listing/order/revenue totals, pending shipments, monthly trends, recent orders
- user: order count/spend, wishlist count, recent orders/reviews

## AI Assistant

- `POST /api/ai/chat` accepts optional auth, validates/normalizes message + history, requires `GEMINI_API_KEY`.
- Builds context from real approved/active listings and active categories using safe projections.
- If keyword search returns nothing, falls back to popular active listings, sets `usedPopularFallback`, adds a matching note to the prompt, and returns `listedBy: "popular-fallback"` so the assistant states no exact matches were found.

## Error Handling & Validation

- Controllers use Zod schemas and return field errors on `400`.
- `apiResponse.ts` maintains the envelope `{ success, message, data, error }`.
- Central error middleware catches unexpected errors.
- API never exposes `passwordHash` in user responses (`projection: { passwordHash: 0 }`).
