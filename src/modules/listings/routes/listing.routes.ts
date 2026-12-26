import { Router } from "express";
import {
  getListings,
  getFeaturedListings,
  getListing,
  getListingInsights,
  createListing,
  updateListing,
  deleteListing,
  getMyListings,
  approveListing,
  rejectListing,
  toggleFeatureListing,
  promoteListing,
} from "../controllers/Listing.controller.js";
import {
  optionalAuth,
  requireAuth,
  requireRole,
  requireSellerApproved,
} from "../../../middleware/auth.middleware.js";

const router = Router();

// Public routes (optionalAuth allows admins to filter all statuses)
router.get("/", optionalAuth, getListings);
router.get("/featured", getFeaturedListings);

// Seller-specific route (MUST be before /:id)
router.get("/seller/me", requireAuth, requireRole("seller", "admin"), getMyListings);

// Single listing view & insights require authentication; public grids use GET /listings
router.get("/:id/insights", requireAuth, getListingInsights);
router.get("/:id", requireAuth, getListing);

// Create listing: approved sellers or admin only
router.post("/", requireAuth, requireRole("seller", "admin"), requireSellerApproved(), createListing);

// Update / delete listing (owner or admin checked in controller)
router.patch("/:id", requireAuth, requireRole("seller", "admin"), requireSellerApproved(), updateListing);
router.delete("/:id", requireAuth, requireRole("seller", "admin"), deleteListing);

// Seller self-service promotion (owner or admin checked in controller)
router.patch(
  "/:id/promote",
  requireAuth,
  requireRole("seller", "admin"),
  requireSellerApproved(),
  promoteListing
);

// Admin moderation routes
router.patch("/:id/approve", requireAuth, requireRole("admin"), approveListing);
router.patch("/:id/reject", requireAuth, requireRole("admin"), rejectListing);
router.patch("/:id/feature", requireAuth, requireRole("admin"), toggleFeatureListing);

export default router;
