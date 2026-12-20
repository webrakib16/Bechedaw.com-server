import { z } from "zod";
export const updateProfileSchema = z.object({
    name: z.string().min(2).max(100).optional(),
    avatar: z.string().url().optional(),
    profileImage: z.string().url().optional(),
    phone: z.string().max(20).optional(),
    address: z.string().max(500).optional(),
    businessName: z.string().min(2).max(200).optional(),
    businessDescription: z.string().min(10).max(2000).optional(),
});
export const sellerApplicationSchema = z
    .object({
    businessName: z.string().min(2).max(200),
    businessDescription: z.string().min(10).max(2000).optional(),
    description: z.string().min(10).max(2000).optional(),
    businessAddress: z.string().min(5).max(500).optional(),
    businessPhone: z.string().min(8).max(20).optional(),
    nidOrDocument: z.string().max(1000).optional(),
    taxId: z.string().optional(),
})
    .refine((data) => Boolean(data.businessDescription || data.description), {
    message: "Business description is required",
    path: ["businessDescription"],
});
export const rejectSellerSchema = z.object({
    reason: z.string().max(500).optional(),
});
export const banUserSchema = z.object({
    isBanned: z.boolean(),
});
export const updateRoleSchema = z.object({
    role: z.enum(["user", "seller", "admin"]),
});
export const paginationSchema = z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
    sort: z.string().optional(),
    order: z.enum(["asc", "desc"]).default("desc"),
});
export const idParamSchema = z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid ID format"),
});
//# sourceMappingURL=user.validation.js.map