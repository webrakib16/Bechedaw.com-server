import { Router } from "express";
import { chatWithAssistant } from "../Controllers/ai.controller.js";
import { optionalAuth } from "../../../middleware/auth.middleware.js";

const router = Router();

router.post("/chat", optionalAuth, chatWithAssistant);

export default router;
