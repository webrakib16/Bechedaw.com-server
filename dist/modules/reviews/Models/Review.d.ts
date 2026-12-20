import { ObjectId, type WithId } from "mongodb";
export interface IReview {
    _id?: ObjectId;
    orderId: ObjectId;
    listingId: ObjectId;
    reviewerId: ObjectId;
    buyerId: ObjectId;
    sellerId: ObjectId;
    userId: ObjectId;
    rating: number;
    comment: string;
    content: string;
    createdAt: Date;
    updatedAt: Date;
}
export type ReviewWithId = WithId<IReview>;
//# sourceMappingURL=Review.d.ts.map