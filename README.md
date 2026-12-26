# Bechedaw.com — Server API

Backend REST API for **Bechedaw.com**, a role-based community buy & sell marketplace for pre-owned goods.

Built with **Node.js, Express 5, TypeScript, MongoDB Native Driver (no Mongoose), Better Auth (JWT + Google OAuth), Stripe, Zod, and Google Gemini AI**.

---

## Live URL

- **API Base URL:** `https://<your-deployed-server-url>/api` *(replace with live URL)*
- **Local Development:** `http://localhost:5000/api`
- **Health Check:** `GET /api/health` or `GET /health`
- **GitHub Repository:** https://github.com/webrakib16/Bechedaw.com-server
- **Client Repository:** https://github.com/webrakib16/Bechedaw.com

---

## Key Features

- **Authentication & RBAC (Better Auth + MongoDB Adapter + JWT Plugin)**
  - Email/password registration with role selection (`user` or `seller` with `pending` approval status) and Google OAuth support.
  - Password validation enforced by Better Auth (min 6 characters, max 128).
  - Dual verification: Better Auth session cookies and `Authorization: Bearer <jwt>` verified through JWKS.
  - **Fresh DB hydration:** `requireAuth` / `optionalAuth` load the current user from MongoDB on every request, so bans, role changes, seller approvals and rejected applications apply immediately.
  - Strict role separation (`admin`, `seller`, `user`) plus `requireSellerApproved` guard for seller-only endpoints.
- **Seller Verification Workflow**
  - Auditable `sellerApplications` collection (`pending` → `approved` / `rejected`).
  - Pending sellers cannot create listings or access seller-only APIs.
  - Rejected applicants return to role `user` (admin accounts are protected), remain visible in admin applications, receive a notification, and can re-apply.
- **Categories & Listings (Advanced Search)**
  - Category CRUD (admin-only); deleting a category with listings is blocked.
  - Listing moderation (`pending` → `approved` / `rejected`), admin featuring, safe deletion (archived when orders exist).
  - Backend search/filter/sort/pagination: keyword search on title/description, category (id or slug), condition, `minPrice`/`maxPrice`, location, featured, sort (`price_asc`, `price_desc`, `popular`, `newest`), pagination.
  - **Seller self-service promotion:** `PATCH /api/listings/:id/promote` lets an approved seller feature/unfeature their own approved/active listing (max 3 active featured listings per seller).
  - Listing insights endpoint for similar products, more from seller, related categories, price insight, verified reviews and seller feedback.
- **Orders, Payments (Stripe), Reviews, Favorites & Cart**
  - Server-side price lookup from MongoDB (never trusts client-supplied amounts).
  - Orders prevent self-purchase and duplicate pending orders; lifecycle `pending` → `confirmed`/`paid` → `shipped` → `delivered`, plus `cancelled`/`refunded`.
  - Stripe Checkout session creation (reuses open unpaid session), backend redirect callback, verify-session endpoint, and raw-body webhook signature verification (`STRIPE_WEBHOOK_SECRET`).
  - Atomic idempotent payment finalization with unique `transactionId`; amount/currency validated against the database order; cancelled/refunded orders cannot be paid; failed/refunded states sync orders, payments and listings.
  - Reviews require a delivered paid order owned by the buyer; duplicate reviews per order are blocked by a unique index.
  - Favorites/wishlist toggle and cart module.
- **In-App Notifications (new)**
  - `notifications` collection and `/api/notifications` endpoints: list with unread count + pagination, mark one read, mark all read.
  - Hooks emit notifications for: listing approved/rejected (seller), seller application approved/rejected (applicant), order placed (seller), payment successful (buyer) / payment received (seller), order shipped/delivered/cancelled/refunded (relevant party), and wishlist price drops when a seller lowers a price.
- **AI Shopping Assistant — Bechedaw Assistant**
  - Powered by Google Gemini (`POST /api/ai/chat`), grounded in real approved/active MongoDB listings and active categories.
  - Configurable `GEMINI_MODEL` (default `gemini-1.5-flash`).
  - Popular-listing fallback is explicitly flagged in the prompt and response (`listedBy: "keyword-match" | "popular-fallback"`) so the model never presents fallback items as exact matches.
- **MongoDB Aggregation Analytics**
  - Admin analytics (`GET /api/admin/analytics`): platform stats, listing status distribution, monthly order/revenue/listing trends, popular categories, seller application trends, top sellers.
  - Seller analytics (`GET /api/admin/seller-analytics`): listings, orders, revenue, pending shipments, monthly trends, recent orders.
  - User analytics (`GET /api/admin/user-analytics`): orders, total spent, wishlist count, recent orders/reviews.
- **Additional Modules**
  - Product inquiries/Q&A (`inquiries`), listing moderation reports (`reports`), dynamic testimonials, public seller profiles, cart, favorites.

---

## Test Credentials (Seeded)

All seeded accounts use password **`Demo@1234`**:

| Role | Email | Password | Notes |
|---|---|---|---|
| **Admin** | `admin@bechedaw.com` | `Demo@1234` | Bechedaw Admin |
| **Seller (Approved)** | `seller@bechedaw.com` | `Demo@1234` | TechHub BD (also `seller2@` … `seller8@bechedaw.com`) |
| **Seller (Pending)** | `pending.seller@bechedaw.com` | `Demo@1234` | Pending seller application |
| **User (Rejected applicant)** | `rejected.seller@bechedaw.com` | `Demo@1234` | Role `user`, sellerStatus `rejected` |
| **User (Buyer)** | `buyer@bechedaw.com` | `Demo@1234` | Orders, reviews, favorites |
| **User (Buyer)** | `buyer2@bechedaw.com` | `Demo@1234` | Orders and favorites |

`npm run db:seed` also creates 12 categories, 78+ listings with detail fields/images, orders/payments/reviews, favorites, 15 inquiries, testimonials, seller applications and the demo admin.

---

## Architecture

Feature-Based Modular Monolith (MongoDB Native Driver only — **no Mongoose**):

```text
src/
  config/          - DB connection, env validation, Better Auth + JWT config, indexes
  middleware/      - Auth/RBAC middleware (DB-hydrated), global error handler
  modules/         - Feature modules (routes + controllers + Models + validation)
    admin/         - Aggregation analytics (admin, seller, user)
    ai/            - Bechedaw Assistant (Google Gemini)
    auth/          - Login, register, Better Auth integration
    cart/          - Shopping cart endpoints
    categories/    - Category CRUD & delete guard
    favorites/     - User wishlist / favorites
    inquiries/     - Listing Q&A between buyers and sellers
    listings/      - Listings CRUD, moderation, promotion, advanced search
    notifications/ - In-app notification center + notification helper service
    orders/        - Order lifecycle (create, ship, deliver, cancel)
    payments/      - Stripe checkout, callback, verify, webhook, history
    reports/       - Listing moderation reports
    reviews/       - Order-verified reviews & admin moderation
    testimonials/  - Homepage testimonials & admin moderation
    users/         - Profile, sellerApplications workflow, admin user management
  routes/          - Root API router & Stripe raw-body webhook router
  scripts/         - seed.ts, seedListingDetails.ts, seedListingImages.ts, ...
  utils/           - apiResponse, order links, param helpers
  app.ts / index.ts - Express app setup, startup, graceful shutdown
```

See `docs/ARCHITECTURE.md`, `docs/AUTH_AND_SECURITY.md`, `docs/PAYMENTS_AND_WEBHOOKS.md`.

---

## Database Collections

Application collections (13):

1. `users` — Accounts, roles, seller approval status, ban status, profile/business info
2. `categories` — Product categories with hierarchy & active status
3. `listings` — Listings with moderation status, featured flag, views, details, delivery/specs
4. `orders` — Purchase orders linking buyer, seller, listing (order + payment status)
5. `payments` — Payment records with unique `orderId` and `transactionId`
6. `reviews` — Buyer feedback with unique `orderId` (one review per delivered order)
7. `favorites` — Saved/wishlisted listings per user
8. `sellerApplications` — Auditable seller upgrade applications
9. `testimonials` — Dynamic homepage testimonials
10. `inquiries` — Product questions, seller replies, open/answered state
11. `reports` — Listing moderation reports
12. `notifications` — In-app notifications per recipient (`isRead`, `readAt`, metadata)
13. `cart_items` — Shopping cart rows per user/listing

Better Auth also uses `sessions`, `accounts`, and `verifications` collections via the MongoDB adapter.

Indexes are created by `setupIndexes()` in `src/config/indexes.ts` (run by `npm run db:seed` and `init-models.ts`).

---

## API Overview

Base prefix: `/api`

- `/auth` — `POST /login`, `POST /register`, `POST /seller-application`, plus Better Auth native endpoints (`/get-session`, `/token`, `/jwks`, OAuth)
- `/users` — `GET /me`, `PATCH /me`, `GET /me/seller-application`, `POST /me/seller-application`, public `GET /sellers/:id`; admin: `GET /`, `GET /seller-applications`, `PATCH /:id/approve-seller`, `PATCH /:id/reject-seller`, `PATCH /:id/promote-seller`, `PATCH /:id/ban`, `PATCH /:id/role`
- `/categories` — `GET /`, `GET /:id`; admin: `POST /`, `PATCH /:id`, `DELETE /:id`
- `/listings` — `GET /`, `GET /featured`, `GET /:id/insights` (auth), `GET /:id` (auth via client), `GET /seller/me`; approved seller: `POST /`, `PATCH /:id`, `DELETE /:id`, `PATCH /:id/promote`; admin: `PATCH /:id/approve`, `PATCH /:id/reject`, `PATCH /:id/feature`
- `/orders` — `POST /`, `GET /`, `GET /:id`, `PATCH /:id/ship`, `PATCH /:id/deliver`, `PATCH /:id/cancel`
- `/payments` — `GET /`, `GET /:id`, `POST /checkout-session`, `POST /verify-session`, `GET /stripe/callback`
- `/webhooks/stripe` — Raw-body Stripe webhook endpoint (`STRIPE_WEBHOOK_SECRET`)
- `/reviews` — `GET /`, `GET /me`, `GET /listing/:id`, `POST /`; admin: `DELETE /:id`
- `/favorites` — `GET /`, `POST /toggle`
- `/cart` — `GET /`, `POST /`, `DELETE /`, `DELETE /:listingId`
- `/inquiries` — `POST /`, `GET /listing/:id`, `PATCH /:id/reply`
- `/reports` — `POST /` (auth); admin: `GET /`, `PATCH /:id`
- `/notifications` — `GET /`, `PATCH /:id/read`, `PATCH /read-all` (all require auth)
- `/ai` — `POST /chat` (Bechedaw Assistant)
- `/admin` — `GET /analytics`, `GET /seller-analytics`, `GET /user-analytics`
- `/testimonials` — `GET /`, `POST /`, admin: `PATCH /:id`, `DELETE /:id`

All API responses follow: `{ success, message, data, error }`.

---

## Environment Variables

Create a `.env` file in the project root (never commit `.env`):

### Required
- `MONGODB_URI` — MongoDB Atlas connection string
- `MONGODB_DATABASE` — Database name (default: `bechedaw`)
- `BETTER_AUTH_SECRET` — Random secret (minimum 32 characters)
- `BETTER_AUTH_URL` — Better Auth base URL (backend URL)
- `FRONTEND_URL` — Allowed frontend origin for CORS, trusted origins & redirects

### Feature-Specific / Optional
- `PORT` — Server port (default: `5000`)
- `NODE_ENV` — `development`, `production`, or `test`
- `BACKEND_URL` — Public backend URL (for Stripe callbacks; defaults from `BETTER_AUTH_URL`)
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` — Google OAuth credentials
- `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET` — Stripe test/live keys
- `GEMINI_API_KEY`, `GEMINI_MODEL` — Google Gemini API credentials (`GEMINI_MODEL` defaults to `gemini-1.5-flash`)
- `EMAIL_FROM`, `RESEND_API_KEY` — Reserved optional email integration vars (not wired to sending yet)

---

## Installation & Scripts

```bash
npm install
npm run dev          # tsx watch on port 5000
npm run build        # compile TypeScript to dist/
npm start            # run compiled server
npm run db:seed      # seed demo data + create indexes (idempotent)
npx tsc --noEmit     # type check
npm run lint         # ESLint (requires an ESLint 9 config file)
```

---

## npm Packages Used

### Dependencies
- `express`, `cors`, `helmet`, `morgan`, `compression`, `cookie-parser`, `express-rate-limit`
- `mongodb` (Native Driver), `better-auth`, `@better-auth/mongo-adapter`
- `stripe`, `@google/generative-ai`
- `zod`, `dotenv`, `bcryptjs`, `jsonwebtoken`, `jose`

### Dev Dependencies
- `typescript`, `tsx`, `nodemon`, `eslint`, `@typescript-eslint/eslint-plugin`, `@typescript-eslint/parser`
- `@types/node`, `@types/express`, `@types/cors`, `@types/morgan`, `@types/cookie-parser`, `@types/compression`, `@types/bcryptjs`, `@types/jsonwebtoken`

---

## Documentation

- `docs/PROJECT_OVERVIEW.md` — product scope and status
- `docs/ARCHITECTURE.md` — module responsibilities, request flow, design decisions
- `docs/AUTH_AND_SECURITY.md` — Better Auth, JWT hydration, RBAC, secrets, seller lifecycle
- `docs/PAYMENTS_AND_WEBHOOKS.md` — Stripe flow, idempotency, refunds, status model
- `docs/DATABASE_SCHEMA.md` — all collections, fields, indexes
- `docs/API_REFERENCE.md` — endpoint reference
- `docs/IMPLEMENTATION_STATUS.md` — requirement coverage and latest changes
- `docs/CHANGELOG.md` — phase history and new changes
