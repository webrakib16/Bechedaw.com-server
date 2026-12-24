import { ObjectId } from "mongodb";

export type ListingConditionGrade = "like-new" | "good" | "fair";

export interface IListingDelivery {
  available?: boolean;
  estimatedDays?: string;
  shippingCharge?: number;
  pickupAvailable?: boolean;
  returnPolicy?: string;
}

export interface IListing {
  _id?: ObjectId;
  title: string;
  description: string;
  images: string[];
  videoUrl?: string;
  price: number;
  originalPrice?: number;
  isNegotiable?: boolean;
  warranty?: string;
  categoryId: ObjectId;
  condition: "new" | "like-new" | "used" | "refurbished";
  conditionGrade?: ListingConditionGrade;
  specifications?: Record<string, string>;
  delivery?: IListingDelivery;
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
