import { ObjectId } from "mongodb";
export type OrderStatus = "pending" | "confirmed" | "paid" | "shipped" | "delivered" | "cancelled" | "refunded";
export type OrderPaymentStatus = "unpaid" | "pending" | "paid" | "completed" | "failed" | "refunded";
export interface IOrder {
    _id?: ObjectId;
    listingId: ObjectId;
    buyerId: ObjectId;
    sellerId: ObjectId;
    amount: number;
    currency: string;
    status: OrderStatus;
    paymentStatus: OrderPaymentStatus;
    stripeSessionId?: string;
    stripePaymentIntentId?: string;
    shippingAddress: {
        name: string;
        phone: string;
        address: string;
        city: string;
        state: string;
        postalCode: string;
        country: string;
    };
    notes?: string;
    createdAt: Date;
    updatedAt: Date;
}
//# sourceMappingURL=Order.d.ts.map