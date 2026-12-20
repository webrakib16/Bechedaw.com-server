import { Request, Response } from "express";
/**
 * Login - Authenticates via Better Auth email/password and returns user + session info.
 */
export declare function login(req: Request, res: Response): Promise<void>;
/**
 * Register - Creates a user via Better Auth (real password hashing + session).
 * Supports role selection: "user" (active immediately) or "seller" (pending admin approval).
 */
export declare function register(req: Request, res: Response): Promise<void>;
/**
 * Re-export seller application submission from users controller
 * so legacy POST /api/auth/seller-application continues to work safely.
 */
export { submitSellerApplication } from "../../users/controllers/User.controller";
//# sourceMappingURL=auth.controller.d.ts.map