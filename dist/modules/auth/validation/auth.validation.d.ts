import { z } from "zod";
export declare const loginSchema: z.ZodObject<{
    email: z.ZodString;
    password: z.ZodString;
}, z.core.$strip>;
export declare const registerSchema: z.ZodObject<{
    email: z.ZodString;
    password: z.ZodString;
    name: z.ZodString;
    role: z.ZodDefault<z.ZodOptional<z.ZodEnum<{
        user: "user";
        seller: "seller";
    }>>>;
    profileImage: z.ZodOptional<z.ZodString>;
    phone: z.ZodOptional<z.ZodString>;
    address: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export declare const sellerApplicationSchema: z.ZodObject<{
    businessName: z.ZodString;
    businessDescription: z.ZodOptional<z.ZodString>;
    description: z.ZodOptional<z.ZodString>;
    businessAddress: z.ZodOptional<z.ZodString>;
    businessPhone: z.ZodOptional<z.ZodString>;
    nidOrDocument: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
//# sourceMappingURL=auth.validation.d.ts.map