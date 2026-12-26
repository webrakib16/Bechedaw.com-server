import { Router } from "express";
import auth from "../modules/auth/routes/index.js";
import users from "../modules/users/routes/index.js";
import categories from "../modules/categories/routes/index.js";
import listings from "../modules/listings/routes/index.js";
import orders from "../modules/orders/routes/index.js";
import payments from "../modules/payments/routes/index.js";
import reviews from "../modules/reviews/routes/index.js";
import favorites from "../modules/favorites/routes/index.js";
import cart from "../modules/cart/routes/index.js";
import ai from "../modules/ai/routes/index.js";
import admin from "../modules/admin/routes/index.js";
import testimonials from "../modules/testimonials/routes/index.js";
import inquiries from "../modules/inquiries/routes/index.js";
import reports from "../modules/reports/routes/index.js";
import notifications from "../modules/notifications/routes/index.js";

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
