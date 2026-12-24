import { z } from "zod";

export const addToCartSchema = z.object({
  listingId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid listing ID format"),
});

export const cartListingParamSchema = z.object({
  listingId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid listing ID format"),
});
