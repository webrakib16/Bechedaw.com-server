import { ObjectId } from "mongodb";

export interface IInquiry {
  _id?: ObjectId;
  listingId: ObjectId;
  sellerId: ObjectId;
  buyerId: ObjectId;
  buyerName: string;
  question: string;
  reply?: string;
  repliedAt?: Date;
  status: "open" | "answered";
  createdAt: Date;
  updatedAt: Date;
}
