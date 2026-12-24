import { Router } from "express";
import {
  getListings,
  getFeaturedListings,
  getListing,
  createListing,
  updateListing,
  deleteListing,
  getMyListings,
  approveListing,
  rejectListing,
  toggleFeatureListing,
} from "../controllers/Listing.controller";
import {
  optionalAuth,
  requireAuth,
  requireRole,
  requireSellerApproved,
} from "../../../middleware/auth.middleware";

const router = Router();

// Public routes (optionalAuth allows admins to filter all statuses)
router.get("/", optionalAuth, getListings);
router.get("/featured", getFeaturedListings);

// Seller-specific route (MUST be before /:id)
router.get("/seller/me", requireAuth, requireRole("seller", "admin"), getMyListings);

// Single listing view requires authentication; public grids use GET /listings
router.get("/:id", requireAuth, getListing);

// Create listing: approved sellers or admin only
router.post("/", requireAuth, requireRole("seller", "admin"), requireSellerApproved(), createListing);

// Update / delete listing (owner or admin checked in controller)
router.patch("/:id", requireAuth, requireRole("seller", "admin"), requireSellerApproved(), updateListing);
router.delete("/:id", requireAuth, requireRole("seller", "admin"), deleteListing);

// Admin moderation routes
router.patch("/:id/approve", requireAuth, requireRole("admin"), approveListing);
router.patch("/:id/reject", requireAuth, requireRole("admin"), rejectListing);
router.patch("/:id/feature", requireAuth, requireRole("admin"), toggleFeatureListing);

export default router;
