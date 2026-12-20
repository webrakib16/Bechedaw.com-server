import { z } from "zod";
const passwordSchema = z
    .string()
    .min(6, "Password must be at least 6 characters")
    .max(128)
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[a-z]/, "Password must contain at least one lowercase letter");
export const loginSchema = z.object({
    email: z.string().email().min(1).max(200),
    password: z.string().min(1, "Password is required").max(128),
});
export const registerSchema = z.object({
    email: z.string().email().min(1).max(200),
    password: passwordSchema,
    name: z.string().min(2).max(100),
    role: z.enum(["user", "seller"]).optional().default("user"),
    profileImage: z.string().url().optional(),
    phone: z.string().max(20).optional(),
    address: z.string().max(500).optional(),
});
export const sellerApplicationSchema = z.object({
    businessName: z.string().min(2).max(200),
    businessDescription: z.string().min(10).max(2000).optional(),
    description: z.string().min(10).max(2000).optional(),
    businessAddress: z.string().min(5).max(500).optional(),
    businessPhone: z.string().min(8).max(20).optional(),
    nidOrDocument: z.string().max(1000).optional(),
}).refine((data) => Boolean(data.businessDescription || data.description), {
    message: "Business description is required",
    path: ["businessDescription"],
});
//# sourceMappingURL=auth.validation.js.map