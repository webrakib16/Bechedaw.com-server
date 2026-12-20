import { z } from "zod";
export const orderCreateSchema = z.object({
    listingId: z.string().regex(/^[0-9a-fA-F]{24}$/),
    shippingAddress: z.object({
        name: z.string().min(2),
        phone: z.string().min(10),
        address: z.string().min(5),
        city: z.string().min(2),
        state: z.string().min(2),
        postalCode: z.string().min(3),
        country: z.string().min(2),
    }),
    notes: z.string().max(1000).optional(),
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
export const orderQuerySchema = z.object({
    type: z.enum(["buyer", "seller"]).default("buyer"),
});
//# sourceMappingURL=order.validation.js.map