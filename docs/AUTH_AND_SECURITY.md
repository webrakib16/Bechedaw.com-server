# Authentication & Security — Bechedaw.com Backend

## Stack

- **Better Auth** with `@better-auth/mongo-adapter` and the **JWT plugin** (`expirationTime: "7d"`).
- **Google OAuth** enabled when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set.
- User model mapped to the `users` collection with additional fields: `role`, `isSellerApproved`, `sellerApplicationStatus`, `sellerStatus`, `isBanned`, `businessName`, `businessDescription`, `avatar`, `profileImage`, `phone`, `address`.
- Session model mapped to `sessions` (7-day expiry, 24-hour update age, 5-minute cookie cache).
- Better Auth native routes are served by `toNodeHandler(auth)` at `/api/auth` (`/get-session`, `/token`, `/jwks`, OAuth callbacks).
- Custom wrapper routes at `/api/auth/login`, `/api/auth/register`, `/api/auth/seller-application` return a signed JWT (`data.token`) plus the normalized user object.

## Token Verification & Fresh DB Hydration

`src/middleware/auth.middleware.ts`:

1. Extracts `Authorization: Bearer <token>`.
2. Verifies the JWT through `verifyJwtToken` (JWKS).
3. Rehydrates the request user from MongoDB `users` by `_id` (`payload.id` or `payload.sub`) with email fallback.
4. Returns `401` if the token is invalid or the user no longer exists.
5. Returns `403` for banned users (`isBanned: true`).
6. Normalizes role to `admin | seller | user` and status fields (`sellerStatus`, `sellerApplicationStatus`, `isSellerApproved`) from current DB values.

Why this matters:
- Banning a user takes effect on their next request (no stale token roles).
- Role changes (`user` ↔ `seller` ↔ `admin`) and admin approvals/rejections apply immediately.
- Deleted users can no longer authenticate.

`optionalAuth` attaches the hydrated user when a valid non-banned token exists and otherwise continues anonymously (used by public listings, AI chat, testimonials).

> Client note: the Next.js client stores the issued JWT in `localStorage["bechedaw_auth_token"]` and sends it as `Authorization: Bearer` along with session cookies via `apiFetch`.

## RBAC Matrix

| Capability | User | Seller (pending/rejected) | Seller (approved) | Admin |
|---|---:|---:|---:|---:|
| Browse/search listings, categories, testimonials | ✓ | ✓ | ✓ | ✓ |
| Create order, pay, cancel own unpaid/paid order, review delivered order | ✓ | ✓ | ✓ | ✓ |
| Wishlist, cart, inquiries, reports | ✓ | ✓ | ✓ | ✓ |
| Apply to become seller | ✓ | ✓ | n/a | ✗ |
| Chat with AI assistant | ✓ | ✓ | ✓ | ✓ |
| Seller dashboard, create/edit/delete own listings, promote own listing | ✗ | ✗ (blocked by `requireSellerApproved` / role guard) | ✓ | ✓ |
| Manage own sales (ship/deliver), seller analytics | ✗ | ✗ | ✓ | ✓ |
| Admin users, seller applications, categories, listing moderation, orders, payments, reviews, reports, analytics | ✗ | ✗ | ✗ | ✓ |

Enforcement layers:
- Route guards: `requireAuth`, `requireRole(...)`, `requireSellerApproved()`.
- Controller ownership checks (`listing.sellerId === req.user.id`, order buyer/seller/admin checks, notification `recipientId === req.user.id`, admin-only controllers).
- Client `RoleGuard` for route UX (not a substitute for API authorization).

## Registration, Login & Seller Lifecycle

1. **Register** (`POST /api/auth/register`): Zod validates name/email/password/role (`user` or `seller`). New sellers start with a pending application (`sellerStatus`/`sellerApplicationStatus: "pending"`, `isSellerApproved: false`). The response returns JWT + user.
2. **Login** (`POST /api/auth/login`): validates credentials via Better Auth, returns JWT + user. Banned users are blocked at request time by middleware.
3. **Become a Seller** (`POST /api/users/me/seller-application`): creates a `sellerApplications` document (`status: "pending"`) and updates user `sellerStatus` / `sellerApplicationStatus` to `pending`. Pending applications block duplicate submissions.
4. **Admin decision**:
   - Approve (`PATCH /api/users/:id/approve-seller`): sets `role: "seller"`, `sellerStatus`/`sellerApplicationStatus: "approved"`, `isSellerApproved: true`; updates pending application audit log; sends `seller-approved` notification.
   - Reject (`PATCH /api/users/:id/reject-seller`): admin accounts are protected; sets `role: "user"`, `sellerStatus`/`sellerApplicationStatus: "rejected"`, `isSellerApproved: false`; updates application audit log with optional reason; sends `seller-rejected` notification. Rejected applicants stay regular users and can re-apply.
   - Promote to seller (`PATCH /api/users/:id/promote-seller`) delegates to approval logic.
5. **Admin account protections**: admins cannot submit seller applications and cannot be rejected as sellers.
6. **Ban/Unban** (`PATCH /api/users/:id/ban`): sets `isBanned`; `requireAuth` blocks banned accounts with `403`.

## Validation & Input Handling

- Zod schemas per module validate bodies, params and query strings (IDs must be 24-hex ObjectIds).
- Prices and totals are always resolved server-side from MongoDB.
- Password hashing is handled by Better Auth; API responses omit `passwordHash`.
- Public listing responses omit seller phone numbers and internal fields.

## Network & Platform Security

- **Helmet** security headers (`crossOriginResourcePolicy: cross-origin`, CSP disabled for API convenience).
- **CORS** restricted to `FRONTEND_URL` with credentials.
- **Rate limiting**: 200 requests per 15 minutes per IP on `/api`.
- **Cookies** (production): `sameSite: "none"`, `secure: true`, `httpOnly: true` for cross-site deployed client/API; dev uses `sameSite: "lax"`.
- **Trusted origins**: `[FRONTEND_URL]` in Better Auth.
- **Secrets** live only in server `.env` (`MONGODB_URI`, `BETTER_AUTH_SECRET`, Stripe keys, Gemini key, OAuth keys); `.env` is git-ignored and never exposed to the client.

## Security Notes & Deployment Checklist

- Set strong `BETTER_AUTH_SECRET` (32+ chars) in production and rotate if leaked.
- Set `FRONTEND_URL` to the exact deployed client origin (CORS + Better Auth trusted origins) and `BETTER_AUTH_URL`/`BACKEND_URL` to the public HTTPS API origin.
- Use HTTPS in production so `secure` cookies and OAuth redirects work.
- Configure `STRIPE_WEBHOOK_SECRET` from the production Stripe webhook endpoint (see `PAYMENTS_AND_WEBHOOKS.md`).
- Do not commit `.env`; seed credentials (`Demo@1234`) are for evaluation/demo only — change or remove for production.
- Rate limit is in-memory per process; for multi-instance production consider a shared store.

## Demo Credentials

All seeded accounts use `Demo@1234`:
- Admin: `admin@bechedaw.com`
- Approved sellers: `seller@bechedaw.com` … `seller8@bechedaw.com`
- Pending seller: `pending.seller@bechedaw.com`
- Rejected applicant (role `user`): `rejected.seller@bechedaw.com`
- Buyers: `buyer@bechedaw.com`, `buyer2@bechedaw.com`
