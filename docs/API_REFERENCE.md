# API Reference - Bechedaw.com Backend

## Base URL
`http://localhost:5000/api`

## Response Format
All API responses follow consistent format:
```json
{ "success": true, "message": "Success", "data": {...} }
```
or
```json
{ "success": false, "error": "Error message", "details": {...} }
```

## Health Check
### GET /api/health
- **Response**: `{ "status": "ok", "timestamp": "...", "uptime": number, "environment": "development" }`

## Authentication
All auth routes are under `/api/auth/` and handled by Better Auth.
- Session-based authentication via cookies
- Google OAuth redirect flows
- Protected routes require `Authorization` header or session cookie

## Users

### GET /api/users/me
Get current user profile
- **Auth**: Required
- **Response**: User object (passwordHash excluded)

### PATCH /api/users/me
Update profile
- **Auth**: Required
- **Body**: `{ name, avatar, phone, address }` (partial)
- **Response**: Updated user

### POST /api/users/me/seller-application
Submit seller application
- **Auth**: Required
- **Body**: `{ businessName, businessAddress, businessPhone, description }`
- **Response**: User with role="seller", status="pending"

### GET /api/users
List all users (admin only)
- **Auth**: Required, role: admin
- **Query**: `page`, `limit`, `sort`, `order`, `role`, `status`
- **Response**: Paginated list

### PATCH /api/users/:id/approve-seller
Approve seller (admin only)
- **Auth**: Required, role: admin
- **Param**: `id` (valid ObjectId)
- **Response**: Updated user

### PATCH /api/users/:id/reject-seller
Reject seller (admin only)
- **Auth**: Required, role: admin
- **Param**: `id` (valid ObjectId)
- **Response**: Updated user

### PATCH /api/users/:id/role
Update user role (admin only)
- **Auth**: Required, role: admin
- **Body**: `{ role: "user" | "seller" | "admin" }`
- **Param**: `id` (valid ObjectId)
- **Response**: Updated user

## Categories

### GET /api/categories
List categories with pagination and filtering
- **Auth**: Optional
- **Query**: `page`, `limit`, `sort`, `order`, `isActive`
- **Response**: Paginated list

### GET /api/categories/:id
Get category by ID
- **Auth**: Optional
- **Param**: `id` (valid ObjectId)
- **Response**: Category object

### POST /api/categories
Create category (admin only)
- **Auth**: Required, role: admin
- **Body**: `{ name, slug, description?, image?, parentId?, isActive, sortOrder }`
- **Response**: Created category

### PATCH /api/categories/:id
Update category (admin only)
- **Auth**: Required, role: admin
- **Param**: `id` (valid ObjectId)
- **Body**: Partial category fields
- **Response**: Updated category

### DELETE /api/categories/:id
Delete category (admin only)
- **Auth**: Required, role: admin
- **Param**: `id` (valid ObjectId)
- **Response**: `{ message: "Category deleted successfully" }`

## Listings

### GET /api/listings
List listings with advanced filtering, searching, and pagination
- **Auth**: Optional
- **Query**: `page`, `limit`, `sort`, `order`, `category`, `condition`, `minPrice`, `maxPrice`, `location`, `search`, `status`, `featured`
- **Response**: Paginated list with populated category and seller

### GET /api/listings/featured
Get featured listings (8 most recent featured, approved/active)
- **Auth**: Optional
- **Response**: Array of featured listings

### GET /api/listings/:id
Get listing by ID (includes view increment)
- **Auth**: Optional
- **Param**: `id` (valid ObjectId)
- **Response**: Listing with populated category and seller

### POST /api/listings
Create listing (seller must be approved)
- **Auth**: Required, role: seller, isSellerApproved: true
- **Body**: `{ title, description, images, price, categoryId, condition, location }`
- **Response**: Created listing with status="pending"

### PATCH /api/listings/:id
Update listing
- **Auth**: Required, seller who owns listing OR admin
- **Param**: `id` (valid ObjectId)
- **Body**: Partial listing fields; status resets to "pending" on update
- **Ownership**: listing.sellerId === user.id OR user.role === "admin"
- **Response**: Updated listing

### DELETE /api/listings/:id
Delete listing
- **Auth**: Required, seller who owns listing OR admin
- **Param**: `id` (valid ObjectId)
- **Ownership**: listing.sellerId === user.id OR user.role === "admin"
- **Response**: `{ message: "Listing deleted successfully" }`

### GET /api/listings/seller/me
Get current seller's listings
- **Auth**: Required, role: seller, isSellerApproved: true
- **Query**: `page`, `limit`, `sort`, `order`
- **Response**: Paginated list of seller's listings

## Orders

### POST /api/orders
Create order (checkout)
- **Auth**: Required, role: buyer
- **Body**: `{ listingId, shippingAddress: { name, phone, address, city, state, postalCode, country }, notes? }`
- **Response**: Created order with Stripe session URL

### GET /api/orders
List orders
- **Auth**: Required
- **Query**: `page`, `limit`, `sort`, `order`, `type` (buyer|seller)
- **Response**: Paginated list

### GET /api/orders/:id
Get order by ID
- **Auth**: Required
- **Ownership**: buyer === user OR seller === user OR user.role === "admin"
- **Param**: `id` (valid ObjectId)
- **Response**: Order with populated listing, buyer, seller

### PATCH /api/orders/:id/ship
Mark order as shipped (seller or admin)
- **Auth**: Required, seller or admin
- **Param**: `id` (valid ObjectId)
- **Condition**: order.paymentStatus === "completed"
- **Response**: Updated order

### PATCH /api/orders/:id/deliver
Mark order as delivered (buyer or admin)
- **Auth**: Required, buyer or admin
- **Param**: `id` (valid ObjectId)
- **Condition**: order.status === "shipped"
- **Response**: Updated order

## Payments

### POST /api/payments
Create payment record
- **Auth**: Required (internal use)
- **Body**: `{ orderId, paymentIntentId, amount, currency? }`
- **Response**: Created payment

### GET /api/payments/:id
Get payment by ID
- **Auth**: Required (internal use)
- **Param**: `id` (valid ObjectId)
- **Response**: Payment object

### PATCH /api/payments/:id/status
Update payment status
- **Auth**: Required (internal use)
- **Param**: `id` (valid ObjectId)
- **Body**: `{ status: "pending" | "completed" | "failed" | "refunded" }`
- **Response**: Updated payment

## Reviews

### POST /api/reviews
Create review for listing
- **Auth**: Required
- **Body**: `{ listingId, rating: 1-5, content: min 10 chars }`
- **Condition**: User hasn't already reviewed this listing
- **Response**: Created review

### GET /api/reviews
Get all reviews with pagination
- **Auth**: Optional
- **Query**: `page`, `limit`, `sort`, `order`
- **Response**: Paginated reviews with populated user

### GET /api/listings/:id/reviews
Get reviews for specific listing
- **Auth**: Optional
- **Param**: `id` (valid ObjectId)
- **Query**: `page`, `limit`, `sort`, `order`
- **Response**: Paginated reviews with populated user

## Favorites

### POST /api/favorites/toggle
Toggle favorite status
- **Auth**: Required
- **Body**: `{ listingId }`
- **Response**: `{ favorited: true/false, message }`

### GET /api/favorites
Get user's favorite listings
- **Auth**: Required
- **Query**: `page`, `limit`, `sort`, `order`
- **Response**: Paginated favorite listings with full listing details

## AI

### POST /api/ai/generate-description
Generate AI product description
- **Auth**: Required
- **Body**: `{ title, category, condition, keyFeatures?, price? }`
- **Response**: `{ description }`

### POST /api/ai/price-recommendation
Get AI price recommendation
- **Auth**: Required
- **Body**: `{ title, category, condition, brand?, age?, originalPrice? }`
- **Response**: Price recommendation object

### POST /api/ai/chat
AI chat assistant
- **Auth**: Required
- **Body**: `{ message, context: "buyer"|"seller"|"general", conversationHistory? }`
- **Response**: `{ response }`

### POST /api/ai/analyze-condition
Analyze listing images condition
- **Auth**: Required
- **Body**: `{ images: [url], category }`
- **Response**: `{ analysis: JSON }`