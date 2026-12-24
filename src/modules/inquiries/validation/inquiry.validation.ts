import { z } from "zod";

export const createInquirySchema = z.object({
  listingId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid listing ID"),
  question: z
    .string()
    .trim()
    .min(5, "Question must be at least 5 characters")
    .max(1000, "Question must be 1000 characters or fewer"),
});

export const replyInquirySchema = z.object({
  reply: z
    .string()
    .trim()
    .min(2, "Reply must be at least 2 characters")
    .max(1000, "Reply must be 1000 characters or fewer"),
});
