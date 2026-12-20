import "dotenv/config";
import { connectDB, disconnectDB, getCollection } from "../config/Database";
async function setupDatabase() {
    await connectDB();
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
    console.log("✓ users indexes ready");
    // 2. categories
    await getCollection("categories").createIndexes([
        { key: { slug: 1 }, unique: true },
        { key: { parentId: 1 } },
        { key: { isActive: 1, sortOrder: 1 } },
    ]);
    console.log("✓ categories indexes ready");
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
    console.log("✓ listings indexes ready");
    // 4. orders (sparse unique stripeSessionId so unpaid orders don't collide on null)
    await getCollection("orders").createIndexes([
        { key: { buyerId: 1, createdAt: -1 } },
        { key: { sellerId: 1, createdAt: -1 } },
        { key: { listingId: 1 } },
        { key: { status: 1 } },
        { key: { paymentStatus: 1 } },
        { key: { stripeSessionId: 1 }, unique: true, sparse: true },
    ]);
    console.log("✓ orders indexes ready");
    // 5. payments
    await getCollection("payments").createIndexes([
        { key: { orderId: 1 }, unique: true },
        { key: { transactionId: 1 }, unique: true },
        { key: { buyerId: 1, createdAt: -1 } },
        { key: { sellerId: 1, createdAt: -1 } },
        { key: { status: 1 } },
        { key: { createdAt: -1 } },
    ]);
    console.log("✓ payments indexes ready");
    // 6. reviews (unique orderId: one review per delivered order)
    await getCollection("reviews").createIndexes([
        { key: { orderId: 1 }, unique: true },
        { key: { listingId: 1 } },
        { key: { sellerId: 1 } },
        { key: { reviewerId: 1 } },
        { key: { createdAt: -1 } },
    ]);
    console.log("✓ reviews indexes ready");
    // 7. favorites
    await getCollection("favorites").createIndexes([
        { key: { userId: 1, listingId: 1 }, unique: true },
        { key: { userId: 1 } },
        { key: { listingId: 1 } },
    ]);
    console.log("✓ favorites indexes ready");
    // 8. sellerApplications (explicitly required by Assignment PDF)
    await getCollection("sellerApplications").createIndexes([
        { key: { userId: 1, createdAt: -1 } },
        { key: { status: 1, createdAt: -1 } },
    ]);
    console.log("✓ sellerApplications indexes ready");
    // 9. testimonials (dynamic homepage testimonials)
    await getCollection("testimonials").createIndexes([
        { key: { isApproved: 1, isFeatured: 1 } },
        { key: { userId: 1 } },
        { key: { createdAt: -1 } },
    ]);
    console.log("✓ testimonials indexes ready");
    console.log("\nAll MongoDB collections and indexes created successfully.");
    await disconnectDB();
}
setupDatabase().catch((err) => {
    console.error("Failed to set up database:", err);
    process.exit(1);
});
//# sourceMappingURL=init-models.js.map