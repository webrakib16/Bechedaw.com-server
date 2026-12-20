import { ObjectId } from "mongodb";
export type PaymentStatus = "pending" | "paid" | "completed" | "failed" | "refunded";
export interface IPayment {
    _id?: ObjectId;
    orderId: ObjectId;
    buyerId?: ObjectId;
    sellerId?: ObjectId;
    transactionId: string;
    paymentIntentId?: string;
    stripeSessionId?: string;
    amount: number;
    currency: string;
    method: string;
    status: PaymentStatus;
    gatewayResponse?: Record<string, unknown>;
    createdAt: Date;
    updatedAt: Date;
}
//# sourceMappingURL=Payment.d.ts.map