import "dotenv/config";
import { connectDB, disconnectDB } from "../config/Database";
import { setupIndexes } from "../config/indexes";
async function setupDatabase() {
    await connectDB();
    await setupIndexes();
    await disconnectDB();
}
setupDatabase().catch((err) => {
    console.error("Failed to set up database:", err);
    process.exit(1);
});
//# sourceMappingURL=init-models.js.map