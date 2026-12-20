import { z } from "zod";
export declare const orderCreateSchema: z.ZodObject<{
    listingId: z.ZodString;
    shippingAddress: z.ZodObject<{
        name: z.ZodString;
        phone: z.ZodString;
        address: z.ZodString;
        city: z.ZodString;
        state: z.ZodString;
        postalCode: z.ZodString;
        country: z.ZodString;
    }, z.core.$strip>;
    notes: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export declare const idParamSchema: z.ZodObject<{
    id: z.ZodString;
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
export declare const orderQuerySchema: z.ZodObject<{
    type: z.ZodDefault<z.ZodEnum<{
        seller: "seller";
        buyer: "buyer";
    }>>;
}, z.core.$strip>;
//# sourceMappingURL=order.validation.d.ts.map