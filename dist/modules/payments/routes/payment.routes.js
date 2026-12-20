import { Router } from "express";
import { createCheckoutSession, verifyCheckoutSession, getPayments, getPayment, } from "../controllers/Payment.controller";
import { requireAuth } from "../../../middleware/auth.middleware";
const router = Router();
router.get("/", requireAuth, getPayments);
router.get("/:id", requireAuth, getPayment);
router.post("/checkout-session", requireAuth, createCheckoutSession);
router.post("/verify-session", requireAuth, verifyCheckoutSession);
export default router;
//# sourceMappingURL=payment.routes.js.map