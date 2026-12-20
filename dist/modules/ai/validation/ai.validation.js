import { z } from "zod";
export const chatMessageSchema = z.object({
    message: z.string().min(1, "Message is required").max(1500),
    history: z
        .array(z.object({
        role: z.enum(["user", "model", "assistant"]),
        content: z.string().max(2000),
    }))
        .max(20)
        .optional(),
});
//# sourceMappingURL=ai.validation.js.map