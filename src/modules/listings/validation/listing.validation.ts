import { z } from "zod";

const deliverySchema = z
  .object({
    available: z.boolean().optional(),
    estimatedDays: z.string().trim().max(80).optional(),
    shippingCharge: z.number().min(0).max(50000).optional(),
    pickupAvailable: z.boolean().optional(),
    returnPolicy: z.string().trim().max(300).optional(),
  })
  .optional();

const specificationsSchema = z
  .record(z.string().trim().min(1).max(60), z.string().trim().min(1).max(200))
  .refine((obj) => Object.keys(obj).length <= 20, {
    message: "Maximum 20 specifications allowed",
  })
  .optional();

export const listingCreateSchema = z.object({
  title: z.string().min(3).max(200),
  description: z.string().min(10).max(5000),
  images: z.array(z.string().url()).min(1).max(10),
  videoUrl: z.string().url().optional().or(z.literal("")),
  price: z.number().positive().max(1000000),
  originalPrice: z.number().positive().max(10000000).optional(),
  isNegotiable: z.boolean().optional(),
  warranty: z.string().trim().max(160).optional(),
  categoryId: z.string().regex(/^[0-9a-fA-F]{24}$/),
  condition: z.enum(["new", "like-new", "used", "refurbished"]),
  conditionGrade: z.enum(["like-new", "good", "fair"]).optional(),
  specifications: specificationsSchema,
  delivery: deliverySchema,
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