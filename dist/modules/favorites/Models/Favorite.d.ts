import { ObjectId } from "mongodb";
export interface IFavorite {
    _id?: ObjectId;
    userId: ObjectId;
    listingId: ObjectId;
    createdAt: Date;
}
//# sourceMappingURL=Favorite.d.ts.map