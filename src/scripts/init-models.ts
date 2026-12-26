import "dotenv/config";
import { connectDB, disconnectDB } from "../config/Database.js";
import { setupIndexes } from "../config/indexes.js";

async function setupDatabase() {
  await connectDB();
  await setupIndexes();
  await disconnectDB();
}

setupDatabase().catch((err) => {
  console.error("Failed to set up database:", err);
  process.exit(1);
});
