import { Router } from "express";
import {
  getMe,
  updateProfile,
  getMySellerApplication,
  submitSellerApplication,
  getPublicSellerProfile,
  getAllUsers,
  getSellerApplications,
  approveSeller,
  rejectSeller,
  banOrUnbanUser,
  promoteToSeller,
  updateUserRole,
} from "../controllers/User.controller.js";
import { requireAuth, requireRole } from "../../../middleware/auth.middleware.js";

const router = Router();

// Authenticated user routes
router.get("/me", requireAuth, getMe);
router.patch("/me", requireAuth, updateProfile);
router.get("/me/seller-application", requireAuth, getMySellerApplication);
router.post("/me/seller-application", requireAuth, submitSellerApplication);

// Public seller profile route (must be before /:id routes)
router.get("/sellers/:id", getPublicSellerProfile);

// Admin routes
router.get("/seller-applications", requireAuth, requireRole("admin"), getSellerApplications);
router.get("/", requireAuth, requireRole("admin"), getAllUsers);
router.patch("/:id/approve-seller", requireAuth, requireRole("admin"), approveSeller);
router.patch("/:id/reject-seller", requireAuth, requireRole("admin"), rejectSeller);
router.patch("/:id/promote-seller", requireAuth, requireRole("admin"), promoteToSeller);
router.patch("/:id/ban", requireAuth, requireRole("admin"), banOrUnbanUser);
router.patch("/:id/role", requireAuth, requireRole("admin"), updateUserRole);

export default router;
