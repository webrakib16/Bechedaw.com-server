import { Router } from "express";
import { createReport, getReports, updateReport } from "../controllers/Report.controller.js";
import { requireAuth, requireRole } from "../../../middleware/auth.middleware.js";

const router = Router();

router.post("/", requireAuth, createReport);
router.get("/", requireAuth, requireRole("admin"), getReports);
router.patch("/:id", requireAuth, requireRole("admin"), updateReport);

export default router;
