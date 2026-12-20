import { z } from "zod";
export const reviewCreateSchema = z
    .object({
    orderId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid order ID format"),
    rating: z.number().int().min(1).max(5),
    comment: z.string().min(5).max(1000).optional(),
    content: z.string().min(5).max(1000).optional(),
})
    .refine((data) => Boolean(data.comment || data.content), {
    message: "Review comment is required",
    path: ["comment"],
});
export const idParamSchema = z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid ID format"),
});
export const paginationSchema = z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
    sort: z.string().optional(),
    order: z.enum(["asc", "desc"]).default("desc"),
});
//# sourceMappingURL=review.validation.js.map