import { Router } from "express";
import { handleStripeWebhook } from "../modules/payments/controllers/Payment.controller";
const router = Router();
// Mounted with express.raw({ type: "application/json" }) in src/app.ts
router.post("/stripe", handleStripeWebhook);
export default router;
//# sourceMappingURL=webhooks.js.map