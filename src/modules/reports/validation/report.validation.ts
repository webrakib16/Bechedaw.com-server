import { z } from "zod";

export const createReportSchema = z.object({
  listingId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid listing ID"),
  reason: z.enum([
    "fake_product",
    "incorrect_description",
    "suspicious_seller",
    "duplicate_listing",
    "other",
  ]),
  details: z.string().trim().max(1000).optional(),
});

export const updateReportSchema = z.object({
  status: z.enum(["reviewed", "resolved", "dismissed"]),
  adminNote: z.string().trim().max(1000).optional(),
  archiveListing: z.boolean().optional(),
});
