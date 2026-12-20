import { Router } from "express";
import { chatWithAssistant } from "../Controllers/ai.controller";
import { optionalAuth } from "../../../middleware/auth.middleware";
const router = Router();
router.post("/chat", optionalAuth, chatWithAssistant);
export default router;
//# sourceMappingURL=ai.routes.js.map