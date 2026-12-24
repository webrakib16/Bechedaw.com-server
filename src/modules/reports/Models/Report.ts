import { ObjectId } from "mongodb";

export type ReportReason =
  | "fake_product"
  | "incorrect_description"
  | "suspicious_seller"
  | "duplicate_listing"
  | "other";

export type ReportStatus = "pending" | "reviewed" | "resolved" | "dismissed";

export interface IReport {
  _id?: ObjectId;
  listingId: ObjectId;
  reporterId: ObjectId;
  sellerId: ObjectId;
  reason: ReportReason;
  details?: string;
  status: ReportStatus;
  adminNote?: string;
  reviewedBy?: ObjectId;
  reviewedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}
