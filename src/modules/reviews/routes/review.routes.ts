import { Router } from "express";
import {
  createReview,
  getReviews,
  getMyReviews,
  getListingReviews,
  deleteReview,
} from "../controllers/Review.controller.js";
import { requireAuth, requireRole } from "../../../middleware/auth.middleware.js";

const router = Router();

router.get("/", requireAuth, getReviews);
router.get("/me", requireAuth, getMyReviews);
router.get("/listing/:id", requireAuth, getListingReviews);
router.post("/", requireAuth, createReview);
router.delete("/:id", requireAuth, requireRole("admin"), deleteReview);

export default router;
