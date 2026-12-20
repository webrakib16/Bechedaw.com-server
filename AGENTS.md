# Bechedaw.com Backend - Agent Guidelines

## Project Stack
- **Framework**: Node.js + Express.js + TypeScript
- **Database**: MongoDB Atlas + MongoDB Native Driver ONLY
- **Authentication**: Better Auth + Google OAuth
- **Payments**: Stripe (backend only)
- **AI**: Google Gemini API (backend only)
- **Validation**: Zod

## Prohibited
- ❌ Mongoose or any ODM alternative
- ❌ Plain JavaScript backend source (.js/.jsx)
- ❌ Next.js backend implementation
- ❌ Flat global business architecture (src/routes/, src/controllers/, src/services/, src/models/)
- ❌ Unnecessary abstractions, duplicate logic, empty files

## Architecture
- **Feature-Based Modular Monolith**: All business modules under `src/modules/`
- Each module owns its: routes, controllers, validation, database operations
- Shared infrastructure in `src/config/`, `src/middleware/`, `src/utils/`

## Directory Structure
```text
src/
  config/          - DB connection, env validation, auth config
  middleware/      - Error handling, auth middleware, validation middleware
  modules/         - Feature modules (auth, users, categories, listings, orders, payments, reviews, favorites, ai, admin)
    {module}/
      routes/      - Express routers
      controllers/ - Request handlers
      validation/  - Zod validation schemas
  app.ts           - Express app setup
  server.ts        - Server startup entry point
```

## Commands
- `npm run build` - TypeScript compilation
- `npm run dev` - Development with tsx watch
- `npm start` - Production mode

## Coding Conventions
- Use TypeScript for all source code
- Use MongoDB Native Driver `collection()` method (no Mongoose)
- Use Zod for request validation
- Use environment variables for all configuration
- Never hardcode secrets or credentials
- All API responses: { success, message, data, error }
- Production errors: generic only, no stack traces
- All database IDs: ObjectId format (use `new ObjectId(id)` with try/catch)

## Database
- 7 of 8 required MongoDB collections implemented: users, categories, listings, orders, payments, reviews, favorites
- **8th collection (testimonials)**: requires assignment specification clarification
- Proper indexes on all query fields
- ObjectId conversion: `new ObjectId(id)` with try/catch

## Authentication
- Better Auth as primary auth system
- Google OAuth for social login
- Roles: user, seller, admin
- Seller approval workflow: pending → approved/rejected
- Protected routes via `requireAuth` middleware
- Role-based access control via `requireRole()` and `requireSellerApproved()`
- Better Auth session: uses DB records alongside `mongodbAdapter`; full session lifecycle requires external setup

## Payments
- Stripe integration on backend only
- Payment amounts validated server-side
- Webhook signature verification required (uses `STRIPE_WEBHOOK_SECRET`)
- Idempotent webhook processing (`paymentStatus === "completed"` check)
- Order/payment state consistency maintained across transitions

## AI Integration
- Google Gemini API on backend only
- API key from environment variable `GEMINI_API_KEY`
- Request validation and error handling
- No credential exposure to frontend

## External Configuration Required
1. **MongoDB Atlas**: `MONGODB_URI` connection string
2. **Better Auth**: `BETTER_AUTH_SECRET` (32+ chars), `BETTER_AUTH_URL`
3. **Google Cloud**: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (OAuth 2.0 console)
4. **Stripe**: `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET` (Dashboard test mode)
5. **Google AI**: `GEMINI_API_KEY` (AI Studio) - needed for live Gemini calls

## Verification Commands
```bash
# TypeScript build
cd C:\Project\Bechedaw.com-server && tsc --noEmit

# Lint
npm run lint

# Verify no Mongoose
Select-String -Path "C:\Project\Bechedaw.com-server\src" -Pattern "import mongoose" -Recurse

# Start server (with .env configured)
npm run start
```