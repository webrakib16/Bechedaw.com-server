import { Router } from "express";
import { toggleFavorite, getUserFavorites } from "../controllers/Favorite.controller.js";
import { requireAuth } from "../../../middleware/auth.middleware.js";

const router = Router();

router.post("/toggle", requireAuth, toggleFavorite);
router.get("/", requireAuth, getUserFavorites);

export default router;
