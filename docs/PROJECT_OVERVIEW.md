# Bechedaw.com — Project Overview

## Purpose
Community marketplace for buying and selling pre-owned goods safely and easily in Bangladesh. Buyers discover verified listings, pay securely via Stripe, ask sellers questions, and leave verified reviews; sellers manage listings/orders; admins moderate users, applications, listings, orders, reports and analytics.

## Roles
- **User (buyer):** browse, wishlist, cart, order/pay, review delivered orders, submit inquiries/reports, apply to become a seller.
- **Seller:** approved sellers create/manage listings, promote up to 3 active listings, manage sales/purchases, analytics.
- **Admin:** manage users (ban/unban/role), approve/reject seller applications, moderate listings, manage categories, orders/refunds, payments, reviews, reports, platform analytics.

## Features
- Better Auth authentication (email/password + Google OAuth) with JWT plugin and DB-hydrated request user
- Strict RBAC + seller approval workflow with auditable sellerApplications (rejected applicants revert to `user`)
- Listing CRUD with moderation, archive-on-delete, advanced backend search/filter/sort/pagination, insights, seller self-promotion
- Stripe payment flow with server-side verification, webhook signature validation, idempotent finalization, refund/cancel sync
- Order lifecycle (pending → confirmed/paid → shipped → delivered, cancelled/refunded) and separate payment status
- Order-verified reviews (one per delivered paid order) and favorites/wishlist with price-drop notifications
- In-app notifications module + dashboard bell for listing/seller/order/payment/price-drop events
- Product inquiries/Q&A, listing reports, cart, dynamic testimonials
- Google Gemini AI shopping assistant grounded in real approved listings/categories with labeled fallback
- MongoDB aggregation analytics for admin, seller, and user dashboards
- PDF payment receipts generated on the client for paid orders

## Technology Stack
- **Backend:** Node.js + Express 5 + TypeScript
- **Database:** MongoDB Atlas (Native Driver only)
- **Auth:** Better Auth + MongoDB adapter + JWT plugin, Google OAuth
- **Payments:** Stripe Checkout + webhooks
- **AI:** Google Gemini (`@google/generative-ai`)
- **Validation:** Zod
- **Security/ops:** helmet, CORS, express-rate-limit, compression, morgan, cookie-parser
- **Frontend:** Next.js 16 App Router + React 19 + Tailwind CSS v4 + Framer Motion

## Architecture
Feature-based modular monolith:
- Modules under `src/modules/<name>/{routes,controllers,Models,validation}`
- Shared infrastructure in `src/config`, `src/middleware`, `src/routes`, `src/utils`
- Standard envelope `{ success, message, data, error }`
- 13 application collections + BetterAuth sessions/accounts/verifications

## Current Status
All assignment-required features and three optional distinction features are implemented:
1. Wishlist price-drop notifications
2. PDF invoice/receipt generation
3. Featured listing seller promotion

See `IMPLEMENTATION_STATUS.md` for the requirement-by-requirement checklist and `CHANGELOG.md` for the latest implementation report.
