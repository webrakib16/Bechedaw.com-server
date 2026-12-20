import { ObjectId } from "mongodb";
export interface ICategory {
    _id?: ObjectId;
    name: string;
    slug: string;
    description?: string;
    image?: string;
    parentId?: ObjectId;
    isActive: boolean;
    sortOrder: number;
    createdAt: Date;
    updatedAt: Date;
}
//# sourceMappingURL=Category.d.ts.map