# Bechedaw.com — Server API

Backend REST API for **Bechedaw.com**, a role-based community buy & sell marketplace for pre-owned goods.

Built with **Node.js, Express 5, TypeScript, MongoDB Native Driver, Better Auth (JWT + Google OAuth), Stripe, Zod, and Google Gemini AI**.

---

## Live URL

- **API Base URL:** `https://<your-deployed-server-url>/api` *(replace with live URL)*
- **Local Development:** `http://localhost:5000/api`
- **Health Check:** `GET /api/health` or `GET /health`

---

## Key Features

- **Authentication & RBAC (Better Auth + MongoDB Adapter + JWT Plugin)**
  - Email/password registration with role selection (`user` or `seller` with `pending` approval status).
  - Google OAuth support.
  - Password validation (min 6 characters, at least one uppercase and one lowercase letter).
  - Dual verification middleware: Better Auth session cookies and `Authorization: Bearer <jwt>`.
  - Strict role-based access control (`admin`, `seller`, `user`) with fresh DB hydration (`isSellerApproved`, `sellerStatus`, `isBanned`).
- **Seller Verification Workflow**
  - Dedicated `sellerApplications` collection for auditable seller upgrade requests (`pending` → `approved` / `rejected`).
  - Pending sellers cannot create listings or access seller-only APIs.
- **Categories & Listings (Challenge 2: Advanced Search)**
  - Full category CRUD (admin-only); prevents deleting categories with attached listings.
  - Listing moderation (`pending` → `approved` / `rejected`, featuring/unfeaturing).
  - Backend MongoDB query filtering: search (title & description), category, condition, price range (`minPrice`/`maxPrice`), location, featured, sorting (`price_asc`, `price_desc`, `popular`, `newest`), and pagination.
  - Safe deletion: listings with existing orders are archived to preserve order history.
- **Orders, Payments (Stripe), Reviews & Favorites**
  - Server-side price lookup from MongoDB (never trusts client-supplied amounts).
  - Stripe Checkout session creation, backend callback & session verification, and raw-body webhook signature verification (`STRIPE_WEBHOOK_SECRET`).
  - Idempotent payment finalization with unique `transactionId`.
  - Order lifecycle: `pending` → `confirmed`/`paid` → `shipped` → `delivered` (or `cancelled`/`refunded`).
  - Reviews allowed only for `delivered` orders, strictly one review per order (`orderId` unique).
  - Favorites/wishlist toggle with aggregation lookup.
  - Shopping cart module (`src/modules/cart`).
- **AI Shopping Assistant — Bechedaw Assistant (Challenge 1)**
  - Powered by **Google Gemini API** (`POST /api/ai/chat`), grounded strictly in real approved MongoDB listings and active categories.
  - Supports configurable `GEMINI_MODEL` environment variable and graceful error handling.
- **Analytics with MongoDB Aggregation Pipelines (Challenge 4)**
  - Admin analytics (`GET /api/admin/analytics`): platform-wide stats, listing status distribution, monthly order/revenue/listing trends, popular categories, seller application trends, and top sellers.
  - Seller analytics (`GET /api/admin/seller-analytics`): seller listings, orders, revenue, pending shipments, monthly trends, and recent orders.
  - User analytics (`GET /api/admin/user-analytics`): total orders, total spent, wishlist count, recent orders, and recent reviews.
- **Dynamic Testimonials**
  - Public approved testimonials (`GET /api/testimonials`), authenticated submission, and admin moderation.

---

## Test Credentials

Replace with your seeded demo accounts before submission:

| Role | Email | Password |
|---|---|---|
| **Admin** | `admin@example.com` | *(set in seed/env)* |
| **Seller (Approved)** | `seller@example.com` | *(set in seed/env)* |
| **User (Buyer)** | `user@example.com` | *(set in seed/env)* |

---

## Architecture

Feature-Based Modular Monolith (MongoDB Native Driver only — **no Mongoose**):

```text
src/
  config/          - DB connection, env validation, Better Auth + JWT config
  middleware/      - Auth/RBAC middleware, global error handler
  modules/         - Feature modules
    admin/         - Aggregation analytics (admin, seller, user)
    ai/            - Bechedaw Assistant (Google Gemini API)
    auth/          - Login, register, Better Auth integration
    cart/          - Shopping cart endpoints
    categories/    - Category CRUD & delete guard
    favorites/     - User wishlist / favorites
    listings/      - Listings CRUD, moderation, search/filter/sort/pagination
    orders/        - Order lifecycle (create, ship, deliver, cancel)
    payments/      - Stripe checkout, callback, verify, webhook, history
    reviews/       - Order-verified reviews & admin moderation
    testimonials/  - Homepage testimonials & admin moderation
    users/         - Profile, sellerApplications workflow, admin user management
  routes/          - Root API router & Stripe raw webhook router
  scripts/         - init-models.ts, seed.ts, test-connection.ts
  utils/           - Standardized apiResponse helper & Express v5 param helpers
  app.ts           - Express app setup
  index.ts         - Server startup & graceful shutdown
```

---

## Database Collections

1. `users` — Accounts, roles, seller approval status, ban status, profile info
2. `categories` — Product categories with hierarchy & active status
3. `listings` — Product listings with status, featured flag, views, text index
4. `orders` — Purchase orders linking buyer, seller, and listing
5. `payments` — Payment records with unique `orderId` and `transactionId`
6. `reviews` — Buyer feedback with unique `orderId`
7. `favorites` — Saved/wishlisted listings per user
8. `sellerApplications` — Auditable seller upgrade applications
9. `testimonials` — Dynamic homepage testimonials

---

## API Overview

Base prefix: `/api`

- `/auth` — `POST /login`, `POST /register`, `POST /seller-application`, plus Better Auth native endpoints (`/get-session`, `/token`, `/jwks`, OAuth)
- `/users` — `GET /me`, `PATCH /me`, `GET /me/seller-application`, `POST /me/seller-application`, admin: `GET /`, `GET /seller-applications`, `PATCH /:id/approve-seller`, `PATCH /:id/reject-seller`, `PATCH /:id/promote-seller`, `PATCH /:id/ban`, `PATCH /:id/role`
- `/categories` — `GET /`, `GET /:id`, admin: `POST /`, `PATCH /:id`, `DELETE /:id`
- `/listings` — `GET /`, `GET /featured`, `GET /seller/me`, `GET /:id`, approved seller: `POST /`, `PATCH /:id`, `DELETE /:id`, admin: `PATCH /:id/approve`, `PATCH /:id/reject`, `PATCH /:id/feature`
- `/orders` — `POST /`, `GET /`, `GET /:id`, `PATCH /:id/ship`, `PATCH /:id/deliver`, `PATCH /:id/cancel`
- `/payments` — `GET /`, `GET /:id`, `POST /checkout-session`, `POST /verify-session`, `GET /stripe/callback`
- `/webhooks/stripe` — Raw-body Stripe webhook endpoint (`STRIPE_WEBHOOK_SECRET`)
- `/reviews` — `GET /`, `GET /me`, `GET /listing/:id`, `POST /`, admin: `DELETE /:id`
- `/favorites` — `GET /`, `POST /toggle`
- `/cart` — Cart management routes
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
- `FRONTEND_URL` — Allowed frontend origin for CORS & redirects

### Feature-Specific / Optional
- `PORT` — Server port (default: `5000`)
- `NODE_ENV` — `development`, `production`, or `test`
- `BACKEND_URL` — Public backend URL (for Stripe callbacks)
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` — Google OAuth credentials
- `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET` — Stripe test/live keys
- `GEMINI_API_KEY`, `GEMINI_MODEL` — Google Gemini API credentials (`GEMINI_MODEL` defaults to `gemini-1.5-flash`)
- `EMAIL_FROM`, `RESEND_API_KEY` — Optional email integration

---

## Installation & Scripts

```bash
# Install dependencies
npm install

# Run database indexes setup
npx tsx src/scripts/init-models.ts

# Test MongoDB connection
npx tsx src/scripts/test-connection.ts

# Development server (watch mode)
npm run dev

# Build TypeScript
npm run build

# Start production server
npm start

# Seed database
npm run db:seed

# Lint
npm run lint
```

---

## npm Packages Used

### Dependencies
- `express`, `cors`, `helmet`, `morgan`, `compression`, `cookie-parser`, `express-rate-limit`
- `mongodb` (Native Driver)
- `better-auth`, `@better-auth/mongo-adapter`
- `stripe`
- `@google/generative-ai`
- `zod`, `dotenv`, `bcryptjs`, `jsonwebtoken`

### Dev Dependencies
- `typescript`, `tsx`, `nodemon`, `eslint`, `@typescript-eslint/eslint-plugin`, `@typescript-eslint/parser`
- `@types/node`, `@types/express`, `@types/cors`, `@types/morgan`, `@types/cookie-parser`, `@types/compression`, `@types/bcryptjs`, `@types/jsonwebtoken`
