import { betterAuth } from "better-auth";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { jwt } from "better-auth/plugins";
import type { Db } from "mongodb";
import { connectDB, getDb } from "./Database.js";
import { env } from "./env.js";

/**
 * Build a Better Auth instance bound to the given database.
 * Includes the JWT plugin for Challenge 3 (token-based auth + RBAC).
 */
function buildAuth(db: Db) {
  return betterAuth({
    database: mongodbAdapter(db),
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    plugins: [
      jwt({
        jwt: {
          expirationTime: "7d",
          definePayload: ({ user }) => ({
            id: user.id,
            email: user.email,
            name: user.name,
            role: (user as Record<string, unknown>).role ?? "user",
            isSellerApproved: Boolean((user as Record<string, unknown>).isSellerApproved),
            sellerApplicationStatus:
              (user as Record<string, unknown>).sellerApplicationStatus ?? "none",
            sellerStatus: (user as Record<string, unknown>).sellerStatus ?? "none",
            isBanned: Boolean((user as Record<string, unknown>).isBanned),
          }),
        },
      }),
    ],
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
      minPasswordLength: 6,
      maxPasswordLength: 128,
    },
    socialProviders: {
      google: {
        clientId: env.GOOGLE_CLIENT_ID || "",
        clientSecret: env.GOOGLE_CLIENT_SECRET || "",
        enabled: !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
      },
    },
    user: {
      modelName: "users",
      additionalFields: {
        role: {
          type: "string",
          defaultValue: "user",
          required: false,
          input: false,
        },
        isSellerApproved: {
          type: "boolean",
          defaultValue: false,
          required: false,
          input: false,
        },
        sellerApplicationStatus: {
          type: "string",
          defaultValue: "none",
          required: false,
          input: false,
        },
        sellerStatus: {
          type: "string",
          defaultValue: "none",
          required: false,
          input: false,
        },
        isBanned: {
          type: "boolean",
          defaultValue: false,
          required: false,
          input: false,
        },
        businessName: {
          type: "string",
          required: false,
        },
        businessDescription: {
          type: "string",
          required: false,
        },
        avatar: {
          type: "string",
          required: false,
        },
        profileImage: {
          type: "string",
          required: false,
        },
        phone: {
          type: "string",
          required: false,
        },
        address: {
          type: "string",
          required: false,
        },
      },
    },
    session: {
      modelName: "sessions",
      expiresIn: 60 * 60 * 24 * 7, // 7 days
      updateAge: 60 * 60 * 24, // 24 hours
      cookieCache: {
        enabled: true,
        maxAge: 60 * 5, // 5 minutes
      },
    },
    account: {
      modelName: "accounts",
    },
    verification: {
      modelName: "verifications",
    },
    trustedOrigins: [env.FRONTEND_URL],
    advanced: {
      crossSubDomainCookies: {
        enabled: false,
      },
      defaultCookieAttributes: {
        sameSite: env.NODE_ENV === "production" ? "none" : "lax",
        secure: env.NODE_ENV === "production",
        httpOnly: true,
      },
    },
  });
}

type AuthInstance = ReturnType<typeof buildAuth>;

let authInstance: AuthInstance | null = null;

/**
 * Initialize Better Auth with MongoDB adapter.
 * Must be called after MongoDB connection is established.
 */
export async function getAuth(): Promise<AuthInstance> {
  if (authInstance) {
    return authInstance;
  }

  await connectDB();
  const db = getDb();

  if (!db) {
    throw new Error("MongoDB database not connected");
  }

  authInstance = buildAuth(db);
  return authInstance;
}

/**
 * Get auth instance for route handlers
 */
export async function getAuthForRoute(): Promise<AuthInstance> {
  return getAuth();
}
