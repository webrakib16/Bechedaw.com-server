import { Router } from "express";
import {
  getCategories,
  getCategory,
  createCategory,
  updateCategory,
  deleteCategory,
} from "../controllers/Category.controller.js";
import { requireAuth, requireRole } from "../../../middleware/auth.middleware.js";

const router = Router();

router.get("/", getCategories);
router.get("/:id", getCategory);
router.post("/", requireAuth, requireRole("admin"), createCategory);
router.patch("/:id", requireAuth, requireRole("admin"), updateCategory);
router.delete("/:id", requireAuth, requireRole("admin"), deleteCategory);

export default router;
