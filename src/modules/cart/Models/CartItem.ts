import { ObjectId } from "mongodb";

export interface ICartItem {
  _id?: ObjectId;
  userId: ObjectId;
  listingId: ObjectId;
  quantity: number;
  createdAt: Date;
  updatedAt: Date;
}
