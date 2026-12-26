import { Request, Response, NextFunction } from "express";
import { verifyJwtToken } from "../config/jwt.js";
import { getCollection, toObjectId } from "../config/Database.js";
import type { IUser } from "../modules/users/Models/User.js";
import { errorResponse } from "../utils/apiResponse.js";

export type UserRole = IUser["role"];

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  isSellerApproved: boolean;
  sellerApplicationStatus: string;
  sellerStatus: string;
  isBanned: boolean;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace. Below line is to allow user to be added to reques
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

function normalizeRole(role: unknown): UserRole {
  return role === "seller" || role === "admin" ? role : "user";
}

function toAuthUser(user: {
  id: string;
  email: string;
  name: string;
  role?: unknown;
  isSellerApproved?: unknown;
  sellerApplicationStatus?: unknown;
  sellerStatus?: unknown;
  isBanned?: unknown;
}): AuthUser {
  const appStatus =
    typeof user.sellerApplicationStatus === "string"
      ? user.sellerApplicationStatus
      : "none";
  const sellerStatus =
    typeof user.sellerStatus === "string" ? user.sellerStatus : appStatus;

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

function getBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return null;
  const token = header.slice(7).trim();
  return token || null;
}

/**
 * Verify the Bearer JWT against the Better Auth JWKS endpoint, then rehydrate
 * the request user from MongoDB so bans, role changes and seller-approval
 * updates take effect immediately rather than waiting for token expiry.
 */
async function resolveUserFromToken(req: Request): Promise<AuthUser | null> {
  const token = getBearerToken(req);
  if (!token) return null;

  let payload;
  try {
    payload = await verifyJwtToken(token);
  } catch {
    return null;
  }

  const id =
    typeof payload.id === "string"
      ? payload.id
      : typeof payload.sub === "string"
        ? payload.sub
        : "";

  if (!id) return null;

  const users = getCollection<IUser>("users");
  const oid = toObjectId(id);
  const email =
    typeof payload.email === "string" ? payload.email.toLowerCase() : "";

  const dbUser = oid
    ? await users.findOne({ _id: oid })
    : email
      ? await users.findOne({ email })
      : null;

  // Token belongs to a user that no longer exists.
  if (!dbUser?._id) return null;

  return toAuthUser({
    id: dbUser._id.toString(),
    email: dbUser.email,
    name: dbUser.name,
    role: dbUser.role,
    isSellerApproved: dbUser.isSellerApproved,
    sellerApplicationStatus:
      dbUser.sellerApplicationStatus ?? dbUser.sellerStatus ?? "none",
    sellerStatus:
      dbUser.sellerStatus ?? dbUser.sellerApplicationStatus ?? "none",
    isBanned: dbUser.isBanned,
  });
}

/**
 * Require authentication middleware.
 * Verifies the Authorization: Bearer <JWT> token via JWKS.
 * Rejects unauthenticated and banned users.
 */
export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = await resolveUserFromToken(req);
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
  } catch (error) {
    console.error("Auth middleware error:", error);
    errorResponse(res, "Authentication failed", 401);
  }
}

/**
 * Require specific role middleware.
 * Only allows users with the specified roles to proceed.
 */
export function requireRole(...roles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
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
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      errorResponse(res, "Unauthorized", 401);
      return;
    }

    if (req.user.role === "admin") {
      next();
      return;
    }

    if (req.user.role !== "seller" || !req.user.isSellerApproved) {
      errorResponse(
        res,
        "Seller account not approved. Your seller application is pending review.",
        403
      );
      return;
    }

    next();
  };
}

/**
 * Optional authentication middleware.
 * Attaches user to req.user if a valid Bearer JWT exists, without failing if absent.
 */
export async function optionalAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = await resolveUserFromToken(req);
    if (user && !user.isBanned) {
      req.user = user;
    }
    next();
  } catch {
    next();
  }
}
