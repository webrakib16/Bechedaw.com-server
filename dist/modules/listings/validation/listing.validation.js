import { z } from "zod";
export const listingCreateSchema = z.object({
    title: z.string().min(3).max(200),
    description: z.string().min(10).max(5000),
    images: z.array(z.string().url()).min(1).max(10),
    price: z.number().positive().max(1000000),
    categoryId: z.string().regex(/^[0-9a-fA-F]{24}$/),
    condition: z.enum(["new", "like-new", "used", "refurbished"]),
    location: z.string().min(2).max(200),
});
export const listingUpdateSchema = listingCreateSchema.partial();
export const idParamSchema = z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid ID format"),
});
export const paginationSchema = z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
    sort: z.string().optional(),
    order: z.enum(["asc", "desc"]).default("desc"),
});
export const listingQuerySchema = paginationSchema.extend({
    category: z.string().optional(),
    condition: z.enum(["new", "like-new", "used", "refurbished"]).optional(),
    minPrice: z.coerce.number().optional(),
    maxPrice: z.coerce.number().optional(),
    location: z.string().optional(),
    search: z.string().optional(),
    status: z.enum(["pending", "approved", "rejected", "sold", "active"]).optional(),
    featured: z.coerce.boolean().optional(),
});
//# sourceMappingURL=listing.validation.js.map