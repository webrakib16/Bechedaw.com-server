import { categoryCreateSchema, categoryUpdateSchema, idParamSchema } from "../validation/category.validation";
import { getCollection, toObjectId } from "../../../config/Database";
import { getParam, getQueryString } from "../../../utils/params";
import { errorResponse, notFoundResponse, successResponse } from "../../../utils/apiResponse";
const CATEGORY_SORT_FIELDS = new Set(["sortOrder", "name", "createdAt"]);
export async function getCategories(req, res) {
    try {
        const page = Math.max(1, Number(getQueryString(req.query.page) ?? 1));
        const limit = Math.min(100, Math.max(1, Number(getQueryString(req.query.limit) ?? 20)));
        const rawSort = getQueryString(req.query.sort) ?? "sortOrder";
        const sortField = CATEGORY_SORT_FIELDS.has(rawSort) ? rawSort : "sortOrder";
        const sortOrder = getQueryString(req.query.order) === "desc" ? -1 : 1;
        const isActive = getQueryString(req.query.isActive);
        const filter = {};
        if (isActive !== undefined) {
            filter.isActive = isActive === "true";
        }
        const categories = getCollection("categories");
        const skip = (page - 1) * limit;
        const [docs, total] = await Promise.all([
            categories
                .find(filter)
                .sort({ [sortField]: sortOrder })
                .skip(skip)
                .limit(limit)
                .toArray(),
            categories.countDocuments(filter),
        ]);
        successResponse(res, {
            items: docs,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        }, "Categories fetched successfully");
    }
    catch (error) {
        console.error("Get categories error:", error);
        errorResponse(res, "Internal server error", 500);
    }
}
export async function getCategory(req, res) {
    try {
        const id = getParam(req.params.id);
        const result = idParamSchema.safeParse({ id });
        if (!result.success) {
            errorResponse(res, "Invalid category ID format", 400, result.error.flatten());
            return;
        }
        const oid = toObjectId(id);
        if (!oid) {
            errorResponse(res, "Invalid category ID format", 400);
            return;
        }
        const categories = getCollection("categories");
        const category = await categories.findOne({ _id: oid });
        if (!category) {
            notFoundResponse(res, "Category not found");
            return;
        }
        successResponse(res, category, "Category fetched successfully");
    }
    catch (error) {
        console.error("Get category error:", error);
        errorResponse(res, "Internal server error", 500);
    }
}
export async function createCategory(req, res) {
    try {
        const result = categoryCreateSchema.safeParse(req.body);
        if (!result.success) {
            errorResponse(res, "Validation failed", 400, result.error.flatten().fieldErrors);
            return;
        }
        const { name, slug, description, image, parentId, isActive, sortOrder } = result.data;
        const categories = getCollection("categories");
        const existingCategory = await categories.findOne({ slug });
        if (existingCategory) {
            errorResponse(res, "Category with this slug already exists", 409);
            return;
        }
        const parentOid = parentId ? toObjectId(parentId) ?? undefined : undefined;
        const now = new Date();
        const newCategory = {
            name,
            slug,
            description,
            image,
            parentId: parentOid,
            isActive: isActive ?? true,
            sortOrder: sortOrder ?? 0,
            createdAt: now,
            updatedAt: now,
        };
        const insertResult = await categories.insertOne(newCategory);
        const created = await categories.findOne({ _id: insertResult.insertedId });
        successResponse(res, created, "Category created successfully", 201);
    }
    catch (error) {
        console.error("Create category error:", error);
        errorResponse(res, "Internal server error", 500);
    }
}
export async function updateCategory(req, res) {
    try {
        const id = getParam(req.params.id);
        const result = idParamSchema.safeParse({ id });
        if (!result.success) {
            errorResponse(res, "Invalid category ID format", 400, result.error.flatten());
            return;
        }
        const oid = toObjectId(id);
        if (!oid) {
            errorResponse(res, "Invalid category ID format", 400);
            return;
        }
        const bodyResult = categoryUpdateSchema.safeParse(req.body);
        if (!bodyResult.success) {
            errorResponse(res, "Validation failed", 400, bodyResult.error.flatten().fieldErrors);
            return;
        }
        const { name, slug, description, image, parentId, isActive, sortOrder } = bodyResult.data;
        const categories = getCollection("categories");
        if (slug) {
            const existingCategory = await categories.findOne({ slug, _id: { $ne: oid } });
            if (existingCategory) {
                errorResponse(res, "Category with this slug already exists", 409);
                return;
            }
        }
        const setFields = { updatedAt: new Date() };
        if (name !== undefined)
            setFields.name = name;
        if (slug !== undefined)
            setFields.slug = slug;
        if (description !== undefined)
            setFields.description = description;
        if (image !== undefined)
            setFields.image = image;
        if (parentId !== undefined)
            setFields.parentId = parentId ? toObjectId(parentId) ?? undefined : undefined;
        if (isActive !== undefined)
            setFields.isActive = isActive;
        if (sortOrder !== undefined)
            setFields.sortOrder = sortOrder;
        const updatedCategory = await categories.findOneAndUpdate({ _id: oid }, { $set: setFields }, { returnDocument: "after" });
        if (!updatedCategory) {
            notFoundResponse(res, "Category not found");
            return;
        }
        successResponse(res, updatedCategory, "Category updated successfully");
    }
    catch (error) {
        console.error("Update category error:", error);
        errorResponse(res, "Internal server error", 500);
    }
}
export async function deleteCategory(req, res) {
    try {
        const id = getParam(req.params.id);
        const result = idParamSchema.safeParse({ id });
        if (!result.success) {
            errorResponse(res, "Invalid category ID format", 400, result.error.flatten());
            return;
        }
        const oid = toObjectId(id);
        if (!oid) {
            errorResponse(res, "Invalid category ID format", 400);
            return;
        }
        // PDF requirement: Prevent deletion of categories that have listings attached
        const listings = getCollection("listings");
        const attachedCount = await listings.countDocuments({ categoryId: oid });
        if (attachedCount > 0) {
            errorResponse(res, `Cannot delete category with ${attachedCount} attached listing(s). Reassign or remove them first.`, 409);
            return;
        }
        const categories = getCollection("categories");
        const deletedCategory = await categories.findOneAndDelete({ _id: oid });
        if (!deletedCategory) {
            notFoundResponse(res, "Category not found");
            return;
        }
        successResponse(res, { id }, "Category deleted successfully");
    }
    catch (error) {
        console.error("Delete category error:", error);
        errorResponse(res, "Internal server error", 500);
    }
}
//# sourceMappingURL=Category.controller.js.map