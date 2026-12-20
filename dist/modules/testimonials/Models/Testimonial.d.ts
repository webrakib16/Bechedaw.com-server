import { ObjectId } from "mongodb";
export interface ITestimonial {
    _id?: ObjectId;
    userId: ObjectId;
    content: string;
    rating: number;
    isApproved: boolean;
    isFeatured: boolean;
    createdAt: Date;
    updatedAt: Date;
}
//# sourceMappingURL=Testimonial.d.ts.map