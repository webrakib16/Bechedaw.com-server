import "dotenv/config";
import { connectDB, disconnectDB } from "../config/Database";
async function testConnection() {
    try {
        const db = await connectDB();
        console.log("✓ MongoDB connection successful");
        console.log("Database:", db.databaseName);
        const collections = await db.listCollections().toArray();
        console.log("\nExisting collections:");
        collections.forEach((col) => {
            console.log(`  - ${col.name}`);
        });
        const requiredCollections = [
            "users",
            "categories",
            "listings",
            "orders",
            "payments",
            "reviews",
            "favorites",
            "sellerApplications",
            "testimonials",
        ];
        const existingNames = collections.map((col) => col.name);
        const missing = requiredCollections.filter((c) => !existingNames.includes(c));
        if (missing.length > 0) {
            console.log("\nMissing collections (will be created on init/use):", missing);
        }
        else {
            console.log("\n✓ All required collections exist");
        }
        await disconnectDB();
    }
    catch (error) {
        console.error("✗ MongoDB connection failed:", error);
        process.exit(1);
    }
}
testConnection();
//# sourceMappingURL=test-connection.js.map