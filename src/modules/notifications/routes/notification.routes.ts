import { Router } from "express";
import {
  getMyNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} from "../controllers/Notification.controller.js";
import { requireAuth } from "../../../middleware/auth.middleware.js";

const router = Router();

router.get("/", requireAuth, getMyNotifications);
router.patch("/read-all", requireAuth, markAllNotificationsRead);
router.patch("/:id/read", requireAuth, markNotificationRead);

export default router;
