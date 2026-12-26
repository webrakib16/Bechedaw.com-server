import { getCollection } from "./Database.js";

/**
 * Create the MongoDB indexes required by the marketplace collections.
 * Safe to call repeatedly (createIndexes is idempotent).
 */
export async function setupIndexes(): Promise<void> {
  console.log("Setting up MongoDB collections and indexes...");

  // 1. users
  await getCollection("users").createIndexes([
    { key: { email: 1 }, unique: true },
    { key: { role: 1 } },
    { key: { sellerStatus: 1 } },
    { key: { sellerApplicationStatus: 1 } },
    { key: { isSellerApproved: 1 } },
    { key: { isBanned: 1 } },
  ]);
  console.log("\u2713 users indexes ready");

  // 2. categories
  await getCollection("categories").createIndexes([
    { key: { slug: 1 }, unique: true },
    { key: { parentId: 1 } },
    { key: { isActive: 1, sortOrder: 1 } },
  ]);
  console.log("\u2713 categories indexes ready");

  // 3. listings
  await getCollection("listings").createIndexes([
    { key: { sellerId: 1 } },
    { key: { categoryId: 1 } },
    { key: { status: 1 } },
    { key: { isFeatured: 1, status: 1 } },
    { key: { createdAt: -1 } },
    { key: { price: 1 } },
    { key: { views: -1 } },
    { key: { location: "text", title: "text", description: "text" } },
  ]);
  console.log("\u2713 listings indexes ready");

  // 4. orders (sparse unique stripeSessionId so unpaid orders don't collide on null)
  await getCollection("orders").createIndexes([
    { key: { buyerId: 1, createdAt: -1 } },
    { key: { sellerId: 1, createdAt: -1 } },
    { key: { listingId: 1 } },
    { key: { status: 1 } },
    { key: { paymentStatus: 1 } },
    { key: { stripeSessionId: 1 }, unique: true, sparse: true },
  ]);
  console.log("\u2713 orders indexes ready");

  // 5. payments
  await getCollection("payments").createIndexes([
    { key: { orderId: 1 }, unique: true },
    { key: { transactionId: 1 }, unique: true },
    { key: { buyerId: 1, createdAt: -1 } },
    { key: { sellerId: 1, createdAt: -1 } },
    { key: { status: 1 } },
    { key: { createdAt: -1 } },
  ]);
  console.log("\u2713 payments indexes ready");

  // 6. reviews (unique orderId: one review per delivered order)
  await getCollection("reviews").createIndexes([
    { key: { orderId: 1 }, unique: true },
    { key: { listingId: 1 } },
    { key: { sellerId: 1 } },
    { key: { reviewerId: 1 } },
    { key: { createdAt: -1 } },
  ]);
  console.log("\u2713 reviews indexes ready");

  // 7. favorites
  await getCollection("favorites").createIndexes([
    { key: { userId: 1, listingId: 1 }, unique: true },
    { key: { userId: 1 } },
    { key: { listingId: 1 } },
  ]);
  console.log("\u2713 favorites indexes ready");

  // 8. sellerApplications
  await getCollection("sellerApplications").createIndexes([
    { key: { userId: 1, createdAt: -1 } },
    { key: { status: 1, createdAt: -1 } },
  ]);
  console.log("\u2713 sellerApplications indexes ready");

  // 9. testimonials
  await getCollection("testimonials").createIndexes([
    { key: { isApproved: 1, isFeatured: 1 } },
    { key: { userId: 1 } },
    { key: { createdAt: -1 } },
  ]);
  console.log("\u2713 testimonials indexes ready");

  // 10. inquiries (product Q&A / buyer-seller communication)
  await getCollection("inquiries").createIndexes([
    { key: { listingId: 1, createdAt: -1 } },
    { key: { sellerId: 1, status: 1 } },
    { key: { buyerId: 1, listingId: 1, createdAt: -1 } },
  ]);
  console.log("\u2713 inquiries indexes ready");

  // 11. reports (listing moderation reports)
  await getCollection("reports").createIndexes([
    { key: { listingId: 1, reporterId: 1, status: 1 } },
    { key: { status: 1, createdAt: -1 } },
    { key: { reporterId: 1, createdAt: -1 } },
  ]);
  console.log("\u2713 reports indexes ready");

  // 12. notifications (in-app notification center)
  await getCollection("notifications").createIndexes([
    { key: { recipientId: 1, createdAt: -1 } },
    { key: { recipientId: 1, isRead: 1 } },
  ]);
  console.log("\u2713 notifications indexes ready");

  console.log("All MongoDB collections and indexes created successfully.");
}
