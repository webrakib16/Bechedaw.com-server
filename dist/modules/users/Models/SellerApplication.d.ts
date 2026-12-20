import { ObjectId } from "mongodb";
export type SellerApplicationStatus = "pending" | "approved" | "rejected";
export interface ISellerApplication {
    _id?: ObjectId;
    userId: ObjectId;
    businessName: string;
    businessDescription: string;
    businessAddress?: string;
    businessPhone?: string;
    nidOrDocument?: string;
    status: SellerApplicationStatus;
    reviewedBy?: ObjectId;
    reviewedAt?: Date;
    rejectionReason?: string;
    createdAt: Date;
    updatedAt: Date;
}
//# sourceMappingURL=SellerApplication.d.ts.map