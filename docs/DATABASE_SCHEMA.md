# Database Schema — Bechedaw.com Backend

MongoDB Atlas via the **Native Driver** (`mongodb`). No Mongoose. Every application collection is created lazily with `getCollection<T>(name)`; indexes are created by `setupIndexes()` in `src/config/indexes.ts`.

Application collections: **13**
- `users`, `categories`, `listings`, `orders`, `payments`, `reviews`, `favorites`, `sellerApplications`, `testimonials`, `inquiries`, `reports`, `notifications`, `cart_items`

Better Auth adapter collections: `sessions`, `accounts`, `verifications` (mapped in `src/config/auth.ts`).

---

## 1. users
- `_id`: ObjectId
- `email`: string, unique
- `name`: string
- `passwordHash`/auth fields handled by Better Auth; excluded from API responses
- `emailVerified`: boolean
- `image`, `profileImage`, `avatar`: string (profile image URLs)
- `role`: `"user" | "seller" | "admin"` (default `"user"`)
- `isSellerApproved`: boolean (default `false`)
- `sellerApplicationStatus`: `"none" | "pending" | "approved" | "rejected"`
- `sellerStatus`: `"none" | "pending" | "approved" | "rejected"`
- `isBanned`: boolean
- `businessName`, `businessDescription`: string
- `phone`, `address`: string
- `wishlist?`: ObjectId[] (legacy; favorites collection is source of truth)
- `createdAt`, `updatedAt`: Date

Indexes: `{ email: 1 }` unique, `{ role: 1 }`, `{ sellerStatus: 1 }`, `{ sellerApplicationStatus: 1 }`, `{ isSellerApproved: 1 }`, `{ isBanned: 1 }`.

## 2. categories
- `_id`: ObjectId
- `name`: string, `slug`: string (unique, lowercase)
- `description?`, `image?`: string
- `parentId?`: ObjectId (ref categories)
- `isActive`: boolean, `sortOrder`: number
- `createdAt`, `updatedAt`: Date

Indexes: `{ slug: 1 }` unique, `{ parentId: 1 }`, `{ isActive: 1, sortOrder: 1 }`.

## 3. listings
- `_id`: ObjectId
- `title`, `description`: string
- `images`: string[] (1–10, validated)
- `videoUrl?`: string
- `price`: number (BDT), `originalPrice?`: number, `isNegotiable?`: boolean
- `warranty?`: string
- `categoryId`: ObjectId (ref categories)
- `condition`: `"new" | "like-new" | "used" | "refurbished"`
- `conditionGrade?`: `"like-new" | "good" | "fair"`
- `specifications?`: Record<string, string>
- `delivery?`: `{ available?, estimatedDays?, shippingCharge?, pickupAvailable?, returnPolicy? }`
- `location`: string
- `sellerId`: ObjectId (ref users)
- `status`: `"pending" | "approved" | "rejected" | "sold" | "active" | "archived"` (archived used when deleting listings with order history)
- `isFeatured`: boolean (seller promotion toggles allowed for own approved/active listings)
- `views`: number
- `isSample?`: boolean, `rejectionReason?`: string
- `createdAt`, `updatedAt`: Date

Indexes: `{ sellerId: 1 }`, `{ categoryId: 1 }`, `{ status: 1 }`, `{ isFeatured: 1, status: 1 }`, `{ createdAt: -1 }`, `{ price: 1 }`, `{ views: -1 }`, text index on `location`, `title`, `description`.

## 4. orders
- `_id`: ObjectId
- `listingId`, `buyerId`, `sellerId`: ObjectId
- `amount`: number, `currency`: string (`"bdt"` default)
- `status`: `"pending" | "confirmed" | "paid" | "shipped" | "delivered" | "cancelled" | "refunded"`
- `paymentStatus`: `"unpaid" | "pending" | "paid" | "completed" | "failed" | "refunded"`
- `stripeSessionId?`: string, `stripePaymentIntentId?`: string
- `shippingAddress`: `{ name, phone, address, city, state, postalCode, country }`
- `notes?`: string (max 1000)
- `createdAt`, `updatedAt`: Date

Indexes: `{ buyerId: 1, createdAt: -1 }`, `{ sellerId: 1, createdAt: -1 }`, `{ listingId: 1 }`, `{ status: 1 }`, `{ paymentStatus: 1 }`, `{ stripeSessionId: 1 }` unique sparse.

## 5. payments
- `_id`: ObjectId
- `orderId`: ObjectId (unique)
- `buyerId?`, `sellerId?`: ObjectId
- `transactionId`: string (unique, generated once per order payment)
- `paymentIntentId?`, `stripeSessionId?`: string
- `amount`: number, `currency`: string
- `method`: string (`"stripe"`)
- `status`: `"pending" | "paid" | "completed" | "failed" | "refunded"`
- `gatewayResponse?`: Record<string, unknown>
- `createdAt`, `updatedAt`: Date

Indexes: `{ orderId: 1 }` unique, `{ transactionId: 1 }` unique, `{ buyerId: 1, createdAt: -1 }`, `{ sellerId: 1, createdAt: -1 }`, `{ status: 1 }`, `{ createdAt: -1 }`.

## 6. reviews
- `_id`: ObjectId
- `orderId`: ObjectId (unique — one review per order)
- `listingId`, `sellerId`, `buyerId`, `reviewerId`, `userId`: ObjectId (alias fields kept for listing/dashboard queries)
- `rating`: number (1–5)
- `comment`, `content`: string
- `createdAt`, `updatedAt`: Date

Indexes: `{ orderId: 1 }` unique, `{ listingId: 1 }`, `{ sellerId: 1 }`, `{ reviewerId: 1 }`, `{ createdAt: -1 }`.

## 7. favorites
- `_id`: ObjectId
- `userId`, `listingId`: ObjectId
- `createdAt`: Date

Indexes: `{ userId: 1, listingId: 1 }` unique, `{ userId: 1 }`, `{ listingId: 1 }`.

## 8. sellerApplications
- `_id`: ObjectId
- `userId`: ObjectId
- `businessName`, `businessDescription`: string
- `businessAddress?`, `businessPhone?`, `nidOrDocument?`: string
- `status`: `"pending" | "approved" | "rejected"`
- `reviewedBy?`: ObjectId, `reviewedAt?`: Date
- `rejectionReason?`: string
- `createdAt`, `updatedAt`: Date

Indexes: `{ userId: 1, createdAt: -1 }`, `{ status: 1, createdAt: -1 }`.

## 9. testimonials
- `_id`: ObjectId
- `userId`: ObjectId
- `content`: string, `rating`: number (1–5)
- `isApproved`: boolean, `isFeatured`: boolean
- `createdAt`, `updatedAt`: Date

Indexes: `{ isApproved: 1, isFeatured: 1 }`, `{ userId: 1 }`, `{ createdAt: -1 }`.

## 10. inquiries
- `_id`: ObjectId
- `listingId`, `sellerId`, `buyerId`: ObjectId
- `buyerName`: string
- `question`: string, `reply?`: string, `repliedAt?`: Date
- `status`: `"open" | "answered"`
- `createdAt`, `updatedAt`: Date

Indexes: `{ listingId: 1, createdAt: -1 }`, `{ sellerId: 1, status: 1 }`, `{ buyerId: 1, listingId: 1, createdAt: -1 }`.

## 11. reports
- `_id`: ObjectId
- `listingId`, `reporterId`, `sellerId`: ObjectId
- `reason`: `"fake_product" | "incorrect_description" | "suspicious_seller" | "duplicate_listing" | "other"`
- `details?`: string
- `status`: `"pending" | "reviewed" | "resolved" | "dismissed"`
- `adminNote?`: string, `reviewedBy?`: ObjectId, `reviewedAt?`: Date
- `createdAt`, `updatedAt`: Date

Indexes: `{ listingId: 1, reporterId: 1, status: 1 }`, `{ status: 1, createdAt: -1 }`, `{ reporterId: 1, createdAt: -1 }`.

## 12. notifications (new)
- `_id`: ObjectId
- `recipientId`: ObjectId (ref users)
- `type`: `"listing-approved" | "listing-rejected" | "seller-approved" | "seller-rejected" | "order-placed" | "order-shipped" | "order-delivered" | "order-cancelled" | "payment-successful" | "payment-received" | "price-drop" | "system"`
- `title`, `message`: string
- `link?`: string (dashboard/listing route)
- `metadata?`: Record<string, unknown> (e.g. orderId, listingId, amount, reason)
- `isRead`: boolean (default `false`)
- `readAt?`: Date | null
- `createdAt`, `updatedAt`: Date

Indexes: `{ recipientId: 1, createdAt: -1 }`, `{ recipientId: 1, isRead: 1 }`.

## 13. cart_items
- `_id`: ObjectId
- `userId`, `listingId`: ObjectId
- `quantity`: number
- `createdAt`, `updatedAt`: Date
