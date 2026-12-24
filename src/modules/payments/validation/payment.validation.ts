import { z } from "zod";

export const createCheckoutSessionSchema = z.object({
  orderId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid order ID format"),
});

export const verifySessionSchema = z.object({
  sessionId: z.string().min(1, "sessionId is required"),
});

export const idParamSchema = z.object({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid ID format"),
});
