import { z } from "zod";
export const idParamSchema = z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid ID format"),
});
export const toggleFavoriteSchema = z.object({
    listingId: z.string().regex(/^[0-9a-fA-F]{24}$/),
});
export const paginationSchema = z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
    sort: z.string().optional(),
    order: z.enum(["asc", "desc"]).default("desc"),
});
//# sourceMappingURL=favorite.validation.js.map