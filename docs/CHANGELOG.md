# Changelog — Bechedaw.com Backend

## Phase 1: Foundation & Modular Architecture
- TypeScript + Express 5 + MongoDB Native Driver (no Mongoose) foundation.
- Feature-based module structure under `src/modules/` with shared `src/config`, `src/middleware`, `src/routes`, `src/utils`.
- Standard response envelope `{ success, message, data, error }`, Zod validation, global error handler.

## Phase 2: Authentication & Authorization
- Better Auth with MongoDB adapter, JWT plugin, Google OAuth support, cookie configuration, trusted origins.
- Login/register/seller-application endpoints issuing JWT + normalized user.
- Auth middleware `requireAuth`, `requireRole`, `requireSellerApproved`, `optionalAuth`.
- User management, profile updates, admin user list, ban/unban, role changes.
- Seller verification workflow with auditable `sellerApplications`.

## Phase 3: Marketplace Core
- Categories CRUD with hierarchy, slug uniqueness, delete guard.
- Listings full CRUD, moderation, safe delete/archive, advanced backend search/filter/sort/pagination.
- Listing insights (similar listings, seller listings, related categories, price insight, verified reviews).
- Favorites/wishlist toggle, reviews with verified-purchase rules, product inquiries/Q&A, reports, testimonials.
- Cart module and order creation clearing matching cart items.

## Phase 4: Orders & Stripe Integration
- Order lifecycle (`pending` → `confirmed`/`paid` → `shipped` → `delivered`, `cancelled`/`refunded`) with ownership checks and separate payment status.
- Server-side price resolution from MongoDB; duplicate pending order prevention; self-purchase block.
- Stripe Checkout session creation/reuse, redirect callback, verify-session endpoint, raw-body webhook endpoint.
- Payment history and single payment lookups scoped by role.

## Phase 5: Stripe Webhooks & Payment Security
- Signature-verified webhook handling for `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.expired`, `checkout.session.async_payment_failed`.
- Atomic idempotent payment finalization (claim order only if unpaid/pending, unique `payments.orderId`, unique `transactionId`) and amount/currency/status verification.
- Failed sessions mark unpaid orders failed without downgrading paid/refunded orders.
- Admin/buyer cancel flow handles unpaid cancellation and paid refund, syncs payment + listing and emits notifications.

## Phase 6: MongoDB Aggregation Analytics & Gemini AI
- Admin/seller/user analytics via MongoDB aggregation pipelines.
- Gemini-powered **Bechedaw Assistant** grounded in real approved/active listings and active categories.
- Backend-only AI credentials, Zod-validated input/history, configurable model.
- Honest fallback when no exact keyword matches: prompt note + `listedBy` marker (`keyword-match` | `popular-fallback`).

## Phase 7 + Latest Implementation Report

### Authentication & Security
- `src/middleware/auth.middleware.ts` now verifies Bearer JWT via JWKS and **rehydrates the user from MongoDB on every request**, enforcing live role, seller status and ban state (401 for missing users/invalid tokens, 403 for banned accounts).
- Rejected seller applicants are normalized to role `user` (admin accounts protected), keep auditable application state, and can re-apply.
- Demo `admin@bechedaw.com` seeded; all seed demo accounts use `Demo@1234`.

### Notifications Module (new)
- Added `src/modules/notifications/` with `Notification` model, `Notification.service` helper, controller and routes mounted at `/api/notifications`.
- Endpoints: `GET /api/notifications` (paginated items + `unreadCount`), `PATCH /api/notifications/:id/read` (own only), `PATCH /api/notifications/read-all`.
- Indexes `{ recipientId: 1, createdAt: -1 }` and `{ recipientId: 1, isRead: 1 }` added to `setupIndexes()`.
- Role-aware order links via `src/utils/orderLinks.ts`.
- Hooks added in:
  - `Listing.controller.ts`: approval/rejection notifications, wishlist price-drop alerts on price reductions (seller excluded), `promoteListing`.
  - `User.controller.ts`: seller approval/rejection notifications, rejected role normalization, admin protection.
  - `Order.controller.ts`: order-placed (seller), shipped/delivered/cancelled/refunded notifications.
  - `Payment.controller.ts`: first-time paid finalization emits buyer `payment-successful` and seller `payment-received` notifications.

### Listing Promotion & AI/Marketplace Enhancements
- `PATCH /api/listings/:id/promote` lets an approved seller feature/unfeature their own approved/active listing, capped at 3 active featured listings per seller; route + `promoteListingSchema` added.
- Inquiries/reviews/listing details enhancements wired to current client behavior (e.g., inquiry answer flow, listing insight fields).
- Seed additions: `seedListingDetails.ts`, `seedListingImages.ts` for detailed listings; demo admin and rejected-seller normalization in `seed.ts`.

### Verification
- `npx tsc --noEmit` and `npm run build` pass.
- `npm run db:seed` completes idempotently (12 categories, 79 listings, 23 orders, 21 payments, 15 reviews, 9 favorites, 11 seller applications, 3 testimonials, 15 inquiries, demo accounts, notification indexes).
- API smoke tests passed for health, demo logins, admin user list, rejected applicant visibility/blocking, seller promotion limits, notifications endpoints + mark read/all, order create/cancel, seller notifications, buyer promote denial.
- Live Stripe and Gemini calls remain dependent on external credentials; Stripe redirect/verify session flow is implemented.

### Documentation
- Rewrote `README.md` and refreshed `docs/PROJECT_OVERVIEW.md`, `docs/ARCHITECTURE.md`, `docs/AUTH_AND_SECURITY.md`, `docs/PAYMENTS_AND_WEBHOOKS.md`, `docs/DATABASE_SCHEMA.md`, `docs/API_REFERENCE.md`, `docs/IMPLEMENTATION_STATUS.md`, `docs/CHANGELOG.md`.
- Documentation accurately lists 13 application collections, 15 modules, all API groups, optional features and known external-credential limitations.
