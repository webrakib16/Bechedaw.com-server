import { fromNodeHeaders } from "better-auth/node";
import { getAuthForRoute } from "../config/auth";
import { getCollection, toObjectId } from "../config/Database";
import { errorResponse } from "../utils/apiResponse";
function normalizeRole(role) {
    return role === "seller" || role === "admin" ? role : "user";
}
function toAuthUser(user) {
    const appStatus = typeof user.sellerApplicationStatus === "string"
        ? user.sellerApplicationStatus
        : "none";
    const sellerStatus = typeof user.sellerStatus === "string" ? user.sellerStatus : appStatus;
    return {
        id: user.id,
        email: user.email,
        name: user.name,
        role: normalizeRole(user.role),
        isSellerApproved: Boolean(user.isSellerApproved) || sellerStatus === "approved",
        sellerApplicationStatus: appStatus,
        sellerStatus,
        isBanned: Boolean(user.isBanned),
    };
}
/**
 * Hydrate fresh role/approval/ban state from MongoDB so admin changes
 * take effect immediately even before session cookie cache expires.
 */
async function hydrateUserFromDb(authUser) {
    const oid = toObjectId(authUser.id);
    const users = getCollection("users");
    const dbUser = oid
        ? await users.findOne({ _id: oid }, {
            projection: {
                email: 1,
                name: 1,
                role: 1,
                isSellerApproved: 1,
                sellerApplicationStatus: 1,
                sellerStatus: 1,
                isBanned: 1,
            },
        })
        : await users.findOne({ email: authUser.email }, {
            projection: {
                email: 1,
                name: 1,
                role: 1,
                isSellerApproved: 1,
                sellerApplicationStatus: 1,
                sellerStatus: 1,
                isBanned: 1,
            },
        });
    if (!dbUser) {
        return authUser;
    }
    const appStatus = dbUser.sellerApplicationStatus ?? "none";
    const sellerStatus = dbUser.sellerStatus ?? appStatus;
    return {
        id: dbUser._id.toString(),
        email: dbUser.email,
        name: dbUser.name,
        role: normalizeRole(dbUser.role),
        isSellerApproved: Boolean(dbUser.isSellerApproved) || sellerStatus === "approved",
        sellerApplicationStatus: appStatus,
        sellerStatus,
        isBanned: Boolean(dbUser.isBanned),
    };
}
/**
 * Resolve authenticated user from either:
 * 1) Better Auth session cookies (via auth.api.getSession), or
 * 2) Better Auth JWT Bearer token (Authorization: Bearer <token>).
 */
async function resolveSessionUser(req) {
    const auth = await getAuthForRoute();
    if (!auth)
        return null;
    // 1) Try Better Auth session (handles cookies automatically)
    const session = await auth.api.getSession({
        headers: fromNodeHeaders(req.headers),
    });
    if (session?.user) {
        return hydrateUserFromDb(toAuthUser(session.user));
    }
    // 2) Try Bearer JWT token (Better Auth JWT plugin)
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith("Bearer ")) {
        const token = authHeader.slice(7).trim();
        if (token) {
            const verifyFn = auth.api.verifyJWT;
            if (typeof verifyFn === "function") {
                const verified = await verifyFn({ body: { token } });
                const payload = verified?.payload;
                if (payload && typeof payload.id === "string" && typeof payload.email === "string") {
                    return hydrateUserFromDb(toAuthUser({
                        id: payload.id,
                        email: payload.email,
                        name: typeof payload.name === "string" ? payload.name : "",
                        role: payload.role,
                        isSellerApproved: payload.isSellerApproved,
                        sellerApplicationStatus: payload.sellerApplicationStatus,
                        sellerStatus: payload.sellerStatus,
                        isBanned: payload.isBanned,
                    }));
                }
            }
        }
    }
    return null;
}
/**
 * Require authentication middleware.
 * Rejects unauthenticated and banned users.
 */
export async function requireAuth(req, res, next) {
    try {
        const user = await resolveSessionUser(req);
        if (!user) {
            errorResponse(res, "Unauthorized", 401);
            return;
        }
        if (user.isBanned) {
            errorResponse(res, "Your account has been banned. Contact support.", 403);
            return;
        }
        req.user = user;
        next();
    }
    catch (error) {
        console.error("Auth middleware error:", error);
        errorResponse(res, "Invalid or expired session", 401);
    }
}
/**
 * Require specific role middleware.
 * Only allows users with the specified roles to proceed.
 */
export function requireRole(...roles) {
    return (req, res, next) => {
        if (!req.user) {
            errorResponse(res, "Unauthorized", 401);
            return;
        }
        if (!roles.includes(req.user.role)) {
            errorResponse(res, "Forbidden: Insufficient permissions", 403);
            return;
        }
        next();
    };
}
/**
 * Require seller approval middleware.
 * Only allows approved sellers (or admins) to access seller-only endpoints.
 */
export function requireSellerApproved() {
    return (req, res, next) => {
        if (!req.user) {
            errorResponse(res, "Unauthorized", 401);
            return;
        }
        if (req.user.role === "admin") {
            next();
            return;
        }
        if (req.user.role !== "seller" || !req.user.isSellerApproved) {
            errorResponse(res, "Seller account not approved. Your seller application is pending review.", 403);
            return;
        }
        next();
    };
}
/**
 * Optional authentication middleware.
 * Attaches user to req.user if a valid session/JWT exists, without failing if absent.
 */
export async function optionalAuth(req, _res, next) {
    try {
        const user = await resolveSessionUser(req);
        if (user && !user.isBanned) {
            req.user = user;
        }
        next();
    }
    catch {
        next();
    }
}
//# sourceMappingURL=auth.middleware.js.map