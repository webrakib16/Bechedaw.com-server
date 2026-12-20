import { ObjectId } from "mongodb";
export interface IListing {
    _id?: ObjectId;
    title: string;
    description: string;
    images: string[];
    price: number;
    categoryId: ObjectId;
    condition: "new" | "like-new" | "used" | "refurbished";
    location: string;
    sellerId: ObjectId;
    status: "pending" | "approved" | "rejected" | "sold" | "active";
    isFeatured: boolean;
    views: number;
    isSample?: boolean;
    rejectionReason?: string;
    createdAt: Date;
    updatedAt: Date;
}
//# sourceMappingURL=Listing.d.ts.map