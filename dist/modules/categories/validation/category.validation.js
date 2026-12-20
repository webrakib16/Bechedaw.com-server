import { z } from "zod";
export const categoryCreateSchema = z.object({
    name: z.string().min(2).max(100),
    slug: z.string().min(2).max(100).regex(/^[a-z0-9-]+$/),
    description: z.string().max(500).optional(),
    image: z.string().url().optional(),
    parentId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
    isActive: z.boolean().default(true),
    sortOrder: z.number().int().default(0),
});
export const categoryUpdateSchema = categoryCreateSchema.partial();
export const idParamSchema = z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid ID format"),
});
export const paginationSchema = z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
    sort: z.string().optional(),
    order: z.enum(["asc", "desc"]).default("desc"),
});
//# sourceMappingURL=category.validation.js.map