import { Router } from "express";
import { toggleFavorite, getUserFavorites } from "../controllers/Favorite.controller";
import { requireAuth } from "../../../middleware/auth.middleware";
const router = Router();
router.post("/toggle", requireAuth, toggleFavorite);
router.get("/", requireAuth, getUserFavorites);
export default router;
//# sourceMappingURL=favorite.routes.js.map