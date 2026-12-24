import { Router } from "express";
import {
  createInquiry,
  getListingInquiries,
  replyToInquiry,
} from "../controllers/Inquiry.controller";
import { requireAuth } from "../../../middleware/auth.middleware";

const router = Router();

router.post("/", requireAuth, createInquiry);
router.get("/listing/:id", requireAuth, getListingInquiries);
router.patch("/:id/reply", requireAuth, replyToInquiry);

export default router;
