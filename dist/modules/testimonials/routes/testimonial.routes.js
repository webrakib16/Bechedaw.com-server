import { Router } from "express";
import { getTestimonials, createTestimonial, moderateTestimonial, deleteTestimonial, } from "../controllers/testimonial.controller";
import { optionalAuth, requireAuth, requireRole } from "../../../middleware/auth.middleware";
const router = Router();
router.get("/", optionalAuth, getTestimonials);
router.post("/", requireAuth, createTestimonial);
router.patch("/:id", requireAuth, requireRole("admin"), moderateTestimonial);
router.delete("/:id", requireAuth, requireRole("admin"), deleteTestimonial);
export default router;
//# sourceMappingURL=testimonial.routes.js.map