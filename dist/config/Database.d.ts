import { Db, ObjectId, Document, Collection, IndexDescription } from "mongodb";
/**
 * Connect to MongoDB Atlas using MongoDB Native Driver.
 * Returns the database instance for use by modules.
 * Must be called once at server startup.
 */
export declare function connectDB(): Promise<Db>;
/**
 * Disconnect MongoDB client.
 * Call at server shutdown.
 */
export declare function disconnectDB(): Promise<void>;
/**
 * Get the cached database instance.
 * Used by modules that need db access.
 */
export declare function getDb(): Db | null;
/**
 * Get a collection from the cached database.
 * Each module should use this for its feature-specific collection access.
 */
export declare function getCollection<T extends Document = Document>(name: string): Collection<T>;
/**
 * Convert string to ObjectId safely.
 * Returns null if the string is not a valid 24-char hex ObjectId format.
 */
export declare function toObjectId(id: string | ObjectId | undefined | null): ObjectId | null;
/**
 * Create indexes for a collection.
 * Called during module initialization.
 */
export declare function createIndexes(collectionName: string, indexes: IndexDescription[]): Promise<void>;
//# sourceMappingURL=Database.d.ts.map