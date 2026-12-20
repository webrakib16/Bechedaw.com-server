import { ObjectId } from "mongodb";
export type UserRole = "user" | "seller" | "admin";
export type SellerStatus = "none" | "pending" | "approved" | "rejected";
export interface IUser {
    _id?: ObjectId;
    email: string;
    name: string;
    passwordHash?: string;
    emailVerified: boolean;
    image?: string;
    profileImage?: string;
    role: UserRole;
    isSellerApproved: boolean;
    sellerApplicationStatus: SellerStatus;
    sellerStatus?: SellerStatus;
    businessName?: string;
    businessDescription?: string;
    isBanned?: boolean;
    wishlist?: ObjectId[];
    avatar?: string;
    phone?: string;
    address?: string;
    createdAt: Date;
    updatedAt: Date;
}
//# sourceMappingURL=User.d.ts.map