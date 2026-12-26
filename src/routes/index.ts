import { Router } from "express";
import auth from "../modules/auth/routes";
import users from "../modules/users/routes";
import categories from "../modules/categories/routes";
import listings from "../modules/listings/routes";
import orders from "../modules/orders/routes";
import payments from "../modules/payments/routes";
import reviews from "../modules/reviews/routes";
import favorites from "../modules/favorites/routes";
import cart from "../modules/cart/routes";
import ai from "../modules/ai/routes";
import admin from "../modules/admin/routes";
import testimonials from "../modules/testimonials/routes";
import inquiries from "../modules/inquiries/routes";
import reports from "../modules/reports/routes";
import notifications from "../modules/notifications/routes";

const router = Router();

// Health check
router.get("/health", (_req, res) => {
  res.json({
    success: true,
    status: "ok",
    timestamp: new Date().toISOString(),
  });
});

// Authentication wrapper routes (login, register, seller-application)
router.use("/auth", auth);

// Feature module routes
router.use("/users", users);
router.use("/categories", categories);
router.use("/listings", listings);
router.use("/orders", orders);
router.use("/payments", payments);
router.use("/reviews", reviews);
router.use("/favorites", favorites);
router.use("/cart", cart);
router.use("/ai", ai);
router.use("/admin", admin);
router.use("/testimonials", testimonials);
router.use("/inquiries", inquiries);
router.use("/reports", reports);
router.use("/notifications", notifications);

export default router;
