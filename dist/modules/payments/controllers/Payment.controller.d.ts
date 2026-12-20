import { Request, Response } from "express";
/**
 * Create a Stripe Checkout Session using ONLY server-side DB order amount.
 */
export declare function createCheckoutSession(req: Request, res: Response): Promise<void>;
/**
 * Server-side verification of a Stripe Checkout Session.
 */
export declare function verifyCheckoutSession(req: Request, res: Response): Promise<void>;
/**
 * Stripe Webhook Handler (requires raw body + STRIPE_WEBHOOK_SECRET signature verification).
 */
export declare function handleStripeWebhook(req: Request, res: Response): Promise<void>;
/**
 * Payment history scoped by role (buyer, seller, or admin).
 */
export declare function getPayments(req: Request, res: Response): Promise<void>;
export declare function getPayment(req: Request, res: Response): Promise<void>;
//# sourceMappingURL=Payment.controller.d.ts.map