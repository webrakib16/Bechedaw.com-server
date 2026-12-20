import { Router } from "express";
import { getAdminAnalytics, getSellerAnalytics, getUserAnalytics, } from "../Controllers/admin.controller";
import { requireAuth, requireRole, requireSellerApproved, } from "../../../middleware/auth.middleware";
const router = Router();
router.get("/analytics", requireAuth, requireRole("admin"), getAdminAnalytics);
router.get("/seller-analytics", requireAuth, requireRole("seller", "admin"), requireSellerApproved(), getSellerAnalytics);
router.get("/user-analytics", requireAuth, getUserAnalytics);
export default router;
//# sourceMappingURL=admin.routes.js.map