# Database Schema - MongoDB Collections

## 1. users
- `_id`: ObjectId
- `email`: String, unique, required, lowercase, trimmed
- `name`: String, required, trimmed, max 100
- `passwordHash`: String, select: false (hidden from responses)
- `emailVerified`: Boolean, default: false
- `image`: String (avatar URL)
- `role`: Enum ["user", "seller", "admin"], default: "user"
- `isSellerApproved`: Boolean, default: false
- `sellerApplicationStatus`: Enum ["none", "pending", "approved", "rejected"], default: "none"
- `avatar`: String
- `phone`: String
- `address`: String
- `createdAt`: Date, timestamps
- `updatedAt`: Date, timestamps

### Indexes
- `{ email: 1 }` - unique
- `{ role: 1 }`
- `{ sellerApplicationStatus: 1 }`
- `{ isSellerApproved: 1 }`

## 2. categories
- `_id`: ObjectId
- `name`: String, required, trimmed, max 100
- `slug`: String, unique, lowercase, trimmed, max 100 (regex: ^[a-z0-9-]+$)
- `description`: String, max 500
- `image`: String
- `parentId`: ObjectId, ref: "Category", default: null
- `isActive`: Boolean, default: true
- `sortOrder`: Number, default: 0
- `createdAt`: Date, timestamps
- `updatedAt`: Date, timestamps

### Indexes
- `{ slug: 1 }` - unique
- `{ parentId: 1 }`
- `{ isActive: 1, sortOrder: 1 }`
- `{ isActive: 1 }`

## 3. listings
- `_id`: ObjectId
- `title`: String, required, trimmed, max 200
- `description`: String, required, max 5000
- `images`: [String], required, 1-10 items
- `price`: Number, required, min 0, max 1000000
- `categoryId`: ObjectId, required, ref: "Category"
- `condition`: Enum ["new", "like-new", "used", "refurbished"], required
- `location`: String, required, trimmed, max 200
- `sellerId`: ObjectId, required, ref: "User"
- `status`: Enum ["pending", "approved", "rejected", "sold", "active"], default: "pending"
- `isFeatured`: Boolean, default: false
- `views`: Number, default: 0
- `isSample`: Boolean, default: false
- `rejectionReason`: String, max 500
- `createdAt`: Date, timestamps
- `updatedAt`: Date, timestamps

### Indexes
- `{ sellerId: 1 }`
- `{ categoryId: 1 }`
- `{ status: 1 }`
- `{ isFeatured: 1, status: 1 }`
- `{ createdAt: -1 }`
- `{ price: 1 }`
- `{ $text: { score: { $meta: "textSearch" } } }` - text search on title + description

## 4. orders
- `_id`: ObjectId
- `listingId`: ObjectId, required, ref: "Listing"
- `buyerId`: ObjectId, required, ref: "User"
- `sellerId`: ObjectId, required, ref: "User"
- `amount`: Number, required, min 0
- `currency`: String, default: "usd", lowercase
- `status`: Enum ["pending", "paid", "shipped", "delivered", "cancelled", "refunded"], default: "pending"
- `paymentStatus`: Enum ["pending", "completed", "failed", "refunded"], default: "pending"
- `stripeSessionId`: String, unique
- `stripePaymentIntentId`: String
- `shippingAddress`: Object with name, phone, address, city, state, postalCode, country (all required)
- `notes`: String, max 1000
- `createdAt`: Date, timestamps
- `updatedAt`: Date, timestamps

### Indexes
- `{ buyerId: 1, createdAt: -1 }`
- `{ sellerId: 1, createdAt: -1 }`
- `{ listingId: 1 }`
- `{ status: 1 }`
- `{ stripeSessionId: 1 }` - unique

## 5. payments
- `_id`: ObjectId
- `orderId`: ObjectId, required, unique (references Order)
- `paymentIntentId`: String, required, unique
- `amount`: Number, required
- `currency`: String, default: "usd", lowercase
- `status`: Enum ["pending", "completed", "failed", "refunded"], default: "pending"
- `createdAt`: Date, timestamps
- `updatedAt`: Date, timestamps

### Indexes
- `{ orderId: 1 }` - unique
- `{ paymentIntentId: 1 }` - unique
- `{ status: 1 }`
- `{ createdAt: -1 }`

## 5. reviews
- `_id`: ObjectId
- `listingId`: ObjectId, required, ref: "Listing"
- `buyerId`: ObjectId, required, ref: "User"
- `sellerId`: ObjectId, required, ref: "User"
- `userId`: ObjectId, required, ref: "User"
- `rating`: Number, required, min 1, max 5
- `content`: String, required, min 10, max 1000
- `createdAt`: Date, timestamps
- `updatedAt`: Date, timestamps

### Indexes
- `{ listingId: 1 }`
- `{ userId: 1 }`
- `{ rating: 1 }`
- `{ createdAt: -1 }`

## 6. favorites
- `_id`: ObjectId
- `userId`: ObjectId, required, ref: "User"
- `listingId`: ObjectId, required, ref: "Listing"
- `createdAt`: Date, timestamps

### Indexes
- `{ userId: 1, listingId: 1 }` - unique compound
- `{ userId: 1 }`
- `{ listingId: 1 }`

## 7. testimonials
- `_id`: ObjectId
- `userId`: ObjectId, required, ref: "User"
- `content`: String, required, min 10, max 1000
- `rating`: Number, required, min 1, max 5
- `isApproved`: Boolean, default: false
- `isFeatured`: Boolean, default: false
- `createdAt`: Date, timestamps
- `updatedAt`: Date, timestamps

### Indexes
- `{ isApproved: 1, isFeatured: 1 }`
- `{ userId: 1 }`
- `{ createdAt: -1 }`