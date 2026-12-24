import { Request, Response, NextFunction } from "express";
import type { IUser } from "../modules/users/Models/User";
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
    namespace Express {
        interface Request {
            user?: AuthUser;
        }
    }
}
export interface AuthenticatedRequest extends Request {
    user?: AuthUser;
}
/**
 * Require authentication middleware.
 * Verifies the Authorization: Bearer <JWT> token via JWKS.
 * Rejects unauthenticated and banned users.
 */
export declare function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void>;
/**
 * Require specific role middleware.
 * Only allows users with the specified roles to proceed.
 */
export declare function requireRole(...roles: UserRole[]): (req: AuthenticatedRequest, res: Response, next: NextFunction) => void;
/**
 * Require seller approval middleware.
 * Only allows approved sellers (or admins) to access seller-only endpoints.
 */
export declare function requireSellerApproved(): (req: AuthenticatedRequest, res: Response, next: NextFunction) => void;
/**
 * Optional authentication middleware.
 * Attaches user to req.user if a valid Bearer JWT exists, without failing if absent.
 */
export declare function optionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction): Promise<void>;
//# sourceMappingURL=auth.middleware.d.ts.map