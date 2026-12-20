# Bechedaw.com Backend

## Marketplace API for buying and selling pre-owned goods

## Installation

1. Clone the repository
2. Install dependencies: `npm install`
3. Copy `.env.example` to `.env` and configure environment variables
4. Ensure MongoDB Atlas cluster is accessible
5. Set up Better Auth, Stripe, Google OAuth, and Gemini API credentials

## Running

- Development: `npm run dev`
- Production: `npm start`
- Health check: `GET /api/health`

## API Base URL

`http://localhost:5000/api`

## Modules

- **auth** - Better Auth, Google OAuth, session management
- **users** - User profiles, roles, seller application workflow
- **categories** - Category CRUD with hierarchy
- **listings** - Marketplace listings CRUD with ownership rules
- **orders** - Order lifecycle with Stripe integration
- **payments** - Payment records and status management
- **reviews** - Product reviews and listing feedback
- **favorites** - User favorited listings

## Environment Variables

Required (in `.env`):
- `MONGODB_URI` - MongoDB Atlas connection string
- `MONGODB_DATABASE` - Database name (default: `bechedaw`)
- `BETTER_AUTH_SECRET` - Better Auth secret (min 32 chars)
- `BETTER_AUTH_URL` - Better Auth base URL
- `GOOGLE_CLIENT_ID` - Google OAuth client ID
- `GOOGLE_CLIENT_SECRET` - Google OAuth client secret
- `STRIPE_SECRET_KEY` - Stripe secret key
- `STRIPE_PUBLISHABLE_KEY` - Stripe publishable key
- `STRIPE_WEBHOOK_SECRET` - Stripe webhook secret
- `GEMINI_API_KEY` - Google Gemini API key
- `FRONTEND_URL` - Frontend application URL (default: `http://localhost:3000`)

Optional:
- `NODE_ENV` - `development`, `production`, or `test` (default: `development`)
- `PORT` - Server port (default: `5000`)
- `EMAIL_FROM` - Default email sender
- `RESEND_API_KEY` - Resend API key for email

## Database

8 required MongoDB collections:
1. `users` - User authentication and profiles
2. `categories` - Category taxonomy
3. `listings` - Marketplace listings
4. `orders` - Purchase orders
5. `payments` - Payment records
6. `reviews` - Product reviews
7. `favorites` - User favorited listings
8. `testimonials` - User testimonials

## Architecture

Feature-Based Modular Monolith:
- All business modules under `src/modules/`
- Each module owns its routes, controllers, validation, and data operations
- Shared infrastructure in `src/config/`, `src/middleware/`, `src/utils/`
- MongoDB Native Driver only (no Mongoose in production)

## Security

- Never expose secrets or credentials
- Input validation on all API endpoints
- Role-based access control
- Resource ownership verification
- Stripe webhook signature verification
- Environment variable validation at startup