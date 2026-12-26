import { Router } from "express";
import {
  createOrder,
  getOrders,
  getOrder,
  shipOrder,
  deliverOrder,
  cancelOrder,
} from "../controllers/Order.controller.js";
import { requireAuth } from "../../../middleware/auth.middleware.js";

const router = Router();

router.post("/", requireAuth, createOrder);
router.get("/", requireAuth, getOrders);
router.get("/:id", requireAuth, getOrder);
router.patch("/:id/ship", requireAuth, shipOrder);
router.patch("/:id/deliver", requireAuth, deliverOrder);
router.patch("/:id/cancel", requireAuth, cancelOrder);

export default router;
