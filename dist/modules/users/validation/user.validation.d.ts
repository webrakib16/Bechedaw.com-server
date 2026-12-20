import { z } from "zod";
export declare const updateProfileSchema: z.ZodObject<{
    name: z.ZodOptional<z.ZodString>;
    avatar: z.ZodOptional<z.ZodString>;
    profileImage: z.ZodOptional<z.ZodString>;
    phone: z.ZodOptional<z.ZodString>;
    address: z.ZodOptional<z.ZodString>;
    businessName: z.ZodOptional<z.ZodString>;
    businessDescription: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export declare const sellerApplicationSchema: z.ZodObject<{
    businessName: z.ZodString;
    businessDescription: z.ZodOptional<z.ZodString>;
    description: z.ZodOptional<z.ZodString>;
    businessAddress: z.ZodOptional<z.ZodString>;
    businessPhone: z.ZodOptional<z.ZodString>;
    nidOrDocument: z.ZodOptional<z.ZodString>;
    taxId: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export declare const rejectSellerSchema: z.ZodObject<{
    reason: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export declare const banUserSchema: z.ZodObject<{
    isBanned: z.ZodBoolean;
}, z.core.$strip>;
export declare const updateRoleSchema: z.ZodObject<{
    role: z.ZodEnum<{
        user: "user";
        seller: "seller";
        admin: "admin";
    }>;
}, z.core.$strip>;
export declare const paginationSchema: z.ZodObject<{
    page: z.ZodDefault<z.ZodCoercedNumber<unknown>>;
    limit: z.ZodDefault<z.ZodCoercedNumber<unknown>>;
    sort: z.ZodOptional<z.ZodString>;
    order: z.ZodDefault<z.ZodEnum<{
        asc: "asc";
        desc: "desc";
    }>>;
}, z.core.$strip>;
export declare const idParamSchema: z.ZodObject<{
    id: z.ZodString;
}, z.core.$strip>;
//# sourceMappingURL=user.validation.d.ts.map