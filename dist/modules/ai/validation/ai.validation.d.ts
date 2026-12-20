import { z } from "zod";
export declare const chatMessageSchema: z.ZodObject<{
    message: z.ZodString;
    history: z.ZodOptional<z.ZodArray<z.ZodObject<{
        role: z.ZodEnum<{
            user: "user";
            model: "model";
            assistant: "assistant";
        }>;
        content: z.ZodString;
    }, z.core.$strip>>>;
}, z.core.$strip>;
//# sourceMappingURL=ai.validation.d.ts.map