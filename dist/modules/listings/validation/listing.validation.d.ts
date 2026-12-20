import { z } from "zod";
export declare const listingCreateSchema: z.ZodObject<{
    title: z.ZodString;
    description: z.ZodString;
    images: z.ZodArray<z.ZodString>;
    price: z.ZodNumber;
    categoryId: z.ZodString;
    condition: z.ZodEnum<{
        new: "new";
        "like-new": "like-new";
        used: "used";
        refurbished: "refurbished";
    }>;
    location: z.ZodString;
}, z.core.$strip>;
export declare const listingUpdateSchema: z.ZodObject<{
    title: z.ZodOptional<z.ZodString>;
    description: z.ZodOptional<z.ZodString>;
    images: z.ZodOptional<z.ZodArray<z.ZodString>>;
    price: z.ZodOptional<z.ZodNumber>;
    categoryId: z.ZodOptional<z.ZodString>;
    condition: z.ZodOptional<z.ZodEnum<{
        new: "new";
        "like-new": "like-new";
        used: "used";
        refurbished: "refurbished";
    }>>;
    location: z.ZodOptional<z.ZodString>;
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
export declare const listingQuerySchema: z.ZodObject<{
    page: z.ZodDefault<z.ZodCoercedNumber<unknown>>;
    limit: z.ZodDefault<z.ZodCoercedNumber<unknown>>;
    sort: z.ZodOptional<z.ZodString>;
    order: z.ZodDefault<z.ZodEnum<{
        asc: "asc";
        desc: "desc";
    }>>;
    category: z.ZodOptional<z.ZodString>;
    condition: z.ZodOptional<z.ZodEnum<{
        new: "new";
        "like-new": "like-new";
        used: "used";
        refurbished: "refurbished";
    }>>;
    minPrice: z.ZodOptional<z.ZodCoercedNumber<unknown>>;
    maxPrice: z.ZodOptional<z.ZodCoercedNumber<unknown>>;
    location: z.ZodOptional<z.ZodString>;
    search: z.ZodOptional<z.ZodString>;
    status: z.ZodOptional<z.ZodEnum<{
        pending: "pending";
        approved: "approved";
        rejected: "rejected";
        sold: "sold";
        active: "active";
    }>>;
    featured: z.ZodOptional<z.ZodCoercedBoolean<unknown>>;
}, z.core.$strip>;
//# sourceMappingURL=listing.validation.d.ts.map