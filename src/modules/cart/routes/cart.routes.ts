import { Router } from "express";
import {
  getCart,
  addToCart,
  removeFromCart,
  clearCart,
} from "../Controllers/Cart.controller";
import { requireAuth } from "../../../middleware/auth.middleware";

const router = Router();

router.get("/", requireAuth, getCart);
router.post("/", requireAuth, addToCart);
router.delete("/", requireAuth, clearCart);
router.delete("/:listingId", requireAuth, removeFromCart);

export default router;
