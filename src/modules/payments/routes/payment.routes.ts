import { Router } from "express";
import {
  createCheckoutSession,
  stripeCheckoutCallback,
  verifyCheckoutSession,
  getPayments,
  getPayment,
} from "../controllers/Payment.controller.js";
import { requireAuth } from "../../../middleware/auth.middleware.js";

const router = Router();

// Stripe redirects the buyer's browser here after payment (server-side verification).
router.get("/stripe/callback", stripeCheckoutCallback);

router.get("/", requireAuth, getPayments);
router.get("/:id", requireAuth, getPayment);
router.post("/checkout-session", requireAuth, createCheckoutSession);
router.post("/verify-session", requireAuth, verifyCheckoutSession);

export default router;
