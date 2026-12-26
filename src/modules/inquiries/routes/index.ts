import { Router } from "express";
import {
  createInquiry,
  getListingInquiries,
  replyToInquiry,
} from "../controllers/Inquiry.controller.js";
import { requireAuth } from "../../../middleware/auth.middleware.js";

const router = Router();

router.post("/", requireAuth, createInquiry);
router.get("/listing/:id", requireAuth, getListingInquiries);
router.patch("/:id/reply", requireAuth, replyToInquiry);

export default router;
