import { z } from "zod";
export declare const createCheckoutSessionSchema: z.ZodObject<{
    orderId: z.ZodString;
    successUrl: z.ZodOptional<z.ZodString>;
    cancelUrl: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export declare const verifySessionSchema: z.ZodObject<{
    sessionId: z.ZodString;
}, z.core.$strip>;
export declare const idParamSchema: z.ZodObject<{
    id: z.ZodString;
}, z.core.$strip>;
//# sourceMappingURL=payment.validation.d.ts.map