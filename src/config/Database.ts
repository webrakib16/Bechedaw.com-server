import { MongoClient, Db, ObjectId, Document, Collection, IndexDescription } from "mongodb";
import { env } from "./env.js";

let cachedClient: MongoClient | null = null;
let cachedDb: Db | null = null;

/**
 * Connect to MongoDB Atlas using MongoDB Native Driver.
 * Returns the database instance for use by modules.
 * Must be called once at server startup.
 */
export async function connectDB(): Promise<Db> {
  if (cachedDb) {
    return cachedDb;
  }

  try {
    const client = new MongoClient(env.MONGODB_URI, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    });

    await client.connect();
    cachedClient = client;
    cachedDb = client.db(env.MONGODB_DATABASE);

    // Verify connection with a ping
    await cachedDb.command({ ping: 1 });

    console.log(`MongoDB connected: ${env.MONGODB_DATABASE} database`);
    return cachedDb;
  } catch (error) {
    console.error("MongoDB connection failed:", error);
    cachedClient = null;
    cachedDb = null;
    throw error;
  }
}

/**
 * Disconnect MongoDB client.
 * Call at server shutdown.
 */
export async function disconnectDB(): Promise<void> {
  if (cachedClient) {
    await cachedClient.close();
    cachedClient = null;
  }
  if (cachedDb) {
    cachedDb = null;
  }
  console.log("MongoDB disconnected");
}

/**
 * Get the cached database instance.
 * Used by modules that need db access.
 */
export function getDb(): Db | null {
  return cachedDb;
}

/**
 * Get a collection from the cached database.
 * Each module should use this for its feature-specific collection access.
 */
export function getCollection<T extends Document = Document>(name: string): Collection<T> {
  if (!cachedDb) {
    throw new Error("MongoDB database not connected. Call connectDB() first.");
  }
  return cachedDb.collection<T>(name);
}

/**
 * Convert string to ObjectId safely.
 * Returns null if the string is not a valid 24-char hex ObjectId format.
 */
export function toObjectId(id: string | ObjectId | undefined | null): ObjectId | null {
  if (!id) return null;
  if (id instanceof ObjectId) return id;
  if (!ObjectId.isValid(id)) return null;
  try {
    return new ObjectId(id);
  } catch {
    return null;
  }
}

/**
 * Create indexes for a collection.
 * Called during module initialization.
 */
export async function createIndexes(
  collectionName: string,
  indexes: IndexDescription[]
): Promise<void> {
  const collection = getCollection(collectionName);
  if (indexes.length > 0) {
    await collection.createIndexes(indexes);
    console.log(`Created ${indexes.length} indexes on ${collectionName}`);
  }
}
