import { Router } from "express";
import { login, register, submitSellerApplication } from "../controllers/auth.controller";
import { requireAuth } from "../../../middleware/auth.middleware";
const router = Router();
router.post("/login", login);
router.post("/register", register);
router.post("/seller-application", requireAuth, submitSellerApplication);
export default router;
//# sourceMappingURL=auth.routes.js.map