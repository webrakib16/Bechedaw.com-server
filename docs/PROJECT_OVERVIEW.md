# Bechedaw.com - Project Overview

## Purpose
Community marketplace for buying and selling pre-owned goods safely and easily.

## Features
- Better Auth authentication with email/password and Google OAuth
- Buyer, Seller, and Admin roles
- Seller application and approval workflow
- Listing CRUD with moderation
- Search, filtering, and pagination
- Buyer and seller dashboards
- Admin dashboard with analytics
- Orders and Stripe payment integration
- Stripe webhook verification and idempotency
- MongoDB aggregation-based admin analytics
- Google Gemini AI Assistant
- Product reviews and favorites

## Technology Stack
- **Backend**: Node.js + Express.js + TypeScript
- **Database**: MongoDB Atlas (Native Driver ONLY)
- **Authentication**: Better Auth
- **Payments**: Stripe
- **AI**: Google Gemini API
- **Validation**: Zod
- **Frontend**: Next.js 16.x

## Architecture
Feature-Based Modular Monolith:
- All business features under `src/modules/`
- Each module owns its routes, controllers, validation, and data operations
- Shared infrastructure in `src/config/`, `src/middleware/`, `src/utils/`
- MongoDB Native Driver with 8 required collections

## Required MongoDB Collections
1. `users` - User profiles, roles, seller approval status
2. `categories` - Category taxonomy with parent/child relationships
3. `listings` - Marketplace items with images, pricing, status
4. `orders` - Purchase orders with payment tracking
5. `payments` - Stripe payment records
6. `reviews` - Product ratings and reviews
7. `favorites` - User favorited listings
8. `testimonials` - User testimonials

## API Contracts
- Base URL: `/api`
- Consistent response format: `{ success, message, data, error }`
- Pagination: `{ page, limit, total, totalPages }`
- Authentication via Better Auth cookies/sessions

## Current Status
Phase 1-7 implemented: Foundation, modular architecture, all business modules,
database schemas, API endpoints. See IMPLEMENTATION_STATUS.md for details.