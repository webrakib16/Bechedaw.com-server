import type { ObjectId } from "mongodb";

export type NotificationType =
  | "listing-approved"
  | "listing-rejected"
  | "seller-approved"
  | "seller-rejected"
  | "order-placed"
  | "order-shipped"
  | "order-delivered"
  | "order-cancelled"
  | "payment-successful"
  | "payment-received"
  | "price-drop"
  | "system";

export interface INotification {
  _id?: ObjectId;
  recipientId: ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
  metadata?: Record<string, unknown>;
  isRead: boolean;
  readAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}
