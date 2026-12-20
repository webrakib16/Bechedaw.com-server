import { updateProfileSchema, sellerApplicationSchema, rejectSellerSchema, banUserSchema, updateRoleSchema, idParamSchema, } from "../validation/user.validation";
import { getCollection, toObjectId } from "../../../config/Database";
import { getParam, getQueryString } from "../../../utils/params";
import { errorResponse, notFoundResponse, successResponse } from "../../../utils/apiResponse";
const USER_SORT_FIELDS = new Set(["createdAt", "name", "email", "role"]);
export async function getMe(req, res) {
    try {
        const oid = toObjectId(req.user?.id);
        if (!oid) {
            errorResponse(res, "Unauthorized", 401);
            return;
        }
        const users = getCollection("users");
        const user = await users.findOne({ _id: oid }, { projection: { passwordHash: 0 } });
        if (!user) {
            notFoundResponse(res, "User not found");
            return;
        }
        successResponse(res, user, "Profile fetched successfully");
    }
    catch (error) {
        console.error("Get profile error:", error);
        errorResponse(res, "Internal server error", 500);
    }
}
export async function updateProfile(req, res) {
    try {
        const oid = toObjectId(req.user?.id);
        if (!oid) {
            errorResponse(res, "Unauthorized", 401);
            return;
        }
        const result = updateProfileSchema.safeParse(req.body);
        if (!result.success) {
            errorResponse(res, "Validation failed", 400, result.error.flatten().fieldErrors);
            return;
        }
        const updates = {
            ...result.data,
            updatedAt: new Date(),
        };
        if (result.data.profileImage && !result.data.avatar) {
            updates.avatar = result.data.profileImage;
        }
        if (result.data.avatar && !result.data.profileImage) {
            updates.profileImage = result.data.avatar;
        }
        const users = getCollection("users");
        const user = await users.findOneAndUpdate({ _id: oid }, { $set: updates }, { returnDocument: "after", projection: { passwordHash: 0 } });
        if (!user) {
            notFoundResponse(res, "User not found");
            return;
        }
        successResponse(res, user, "Profile updated successfully");
    }
    catch (error) {
        console.error("Update profile error:", error);
        errorResponse(res, "Internal server error", 500);
    }
}
export async function getMySellerApplication(req, res) {
    try {
        const oid = toObjectId(req.user?.id);
        if (!oid) {
            errorResponse(res, "Unauthorized", 401);
            return;
        }
        const applications = getCollection("sellerApplications");
        const application = await applications.findOne({ userId: oid }, { sort: { createdAt: -1 } });
        successResponse(res, application, "Seller application status fetched");
    }
    catch (error) {
        console.error("Get seller application error:", error);
        errorResponse(res, "Internal server error", 500);
    }
}
export async function submitSellerApplication(req, res) {
    try {
        const oid = toObjectId(req.user?.id);
        if (!oid) {
            errorResponse(res, "Unauthorized", 401);
            return;
        }
        const result = sellerApplicationSchema.safeParse(req.body);
        if (!result.success) {
            errorResponse(res, "Validation failed", 400, result.error.flatten().fieldErrors);
            return;
        }
        const users = getCollection("users");
        const existingUser = await users.findOne({ _id: oid });
        if (!existingUser) {
            notFoundResponse(res, "User not found");
            return;
        }
        if (existingUser.role === "admin") {
            errorResponse(res, "Admin accounts cannot submit seller applications", 400);
            return;
        }
        if (existingUser.isSellerApproved || existingUser.sellerStatus === "approved") {
            errorResponse(res, "You are already an approved seller", 400);
            return;
        }
        const applications = getCollection("sellerApplications");
        const pendingApp = await applications.findOne({ userId: oid, status: "pending" });
        if (pendingApp) {
            errorResponse(res, "You already have a pending seller application", 409);
            return;
        }
        const businessDescription = result.data.businessDescription ?? result.data.description ?? "";
        const now = new Date();
        const insertResult = await applications.insertOne({
            userId: oid,
            businessName: result.data.businessName,
            businessDescription,
            businessAddress: result.data.businessAddress,
            businessPhone: result.data.businessPhone,
            nidOrDocument: result.data.nidOrDocument,
            status: "pending",
            createdAt: now,
            updatedAt: now,
        });
        await users.updateOne({ _id: oid }, {
            $set: {
                businessName: result.data.businessName,
                businessDescription,
                sellerApplicationStatus: "pending",
                sellerStatus: "pending",
                isSellerApproved: false,
                updatedAt: now,
            },
        });
        const created = await applications.findOne({ _id: insertResult.insertedId });
        successResponse(res, created, "Seller application submitted successfully", 201);
    }
    catch (error) {
        console.error("Seller application error:", error);
        errorResponse(res, "Internal server error", 500);
    }
}
export async function getAllUsers(req, res) {
    try {
        const page = Math.max(1, Number(getQueryString(req.query.page) ?? 1));
        const limit = Math.min(100, Math.max(1, Number(getQueryString(req.query.limit) ?? 20)));
        const rawSort = getQueryString(req.query.sort) ?? "createdAt";
        const sortField = USER_SORT_FIELDS.has(rawSort) ? rawSort : "createdAt";
        const sortOrder = getQueryString(req.query.order) === "asc" ? 1 : -1;
        const role = getQueryString(req.query.role);
        const status = getQueryString(req.query.status);
        const search = getQueryString(req.query.search);
        const filter = {};
        if (role === "user" || role === "seller" || role === "admin") {
            filter.role = role;
        }
        if (status === "none" ||
            status === "pending" ||
            status === "approved" ||
            status === "rejected") {
            filter.$or = [{ sellerStatus: status }, { sellerApplicationStatus: status }];
        }
        if (search) {
            const regex = { $regex: search, $options: "i" };
            const searchCond = [{ name: regex }, { email: regex }];
            if (filter.$or) {
                filter.$and = [{ $or: filter.$or }, { $or: searchCond }];
                delete filter.$or;
            }
            else {
                filter.$or = searchCond;
            }
        }
        const users = getCollection("users");
        const skip = (page - 1) * limit;
        const [docs, total] = await Promise.all([
            users
                .find(filter, { projection: { passwordHash: 0 } })
                .sort({ [sortField]: sortOrder })
                .skip(skip)
                .limit(limit)
                .toArray(),
            users.countDocuments(filter),
        ]);
        successResponse(res, {
            items: docs,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        }, "Users fetched successfully");
    }
    catch (error) {
        console.error("Get users error:", error);
        errorResponse(res, "Internal server error", 500);
    }
}
export async function getSellerApplications(req, res) {
    try {
        const page = Math.max(1, Number(getQueryString(req.query.page) ?? 1));
        const limit = Math.min(100, Math.max(1, Number(getQueryString(req.query.limit) ?? 20)));
        const status = getQueryString(req.query.status);
        const filter = {};
        if (status === "pending" || status === "approved" || status === "rejected") {
            filter.status = status;
        }
        const applications = getCollection("sellerApplications");
        const skip = (page - 1) * limit;
        const [items, total] = await Promise.all([
            applications
                .aggregate([
                { $match: filter },
                { $sort: { createdAt: -1 } },
                { $skip: skip },
                { $limit: limit },
                {
                    $lookup: {
                        from: "users",
                        localField: "userId",
                        foreignField: "_id",
                        as: "user",
                        pipeline: [
                            {
                                $project: {
                                    name: 1,
                                    email: 1,
                                    avatar: 1,
                                    profileImage: 1,
                                    phone: 1,
                                    role: 1,
                                    sellerStatus: 1,
                                },
                            },
                        ],
                    },
                },
                { $unwind: { path: "$user", preserveNullAndEmptyArrays: true } },
            ])
                .toArray(),
            applications.countDocuments(filter),
        ]);
        successResponse(res, {
            items,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        }, "Seller applications fetched successfully");
    }
    catch (error) {
        console.error("Get seller applications error:", error);
        errorResponse(res, "Internal server error", 500);
    }
}
export async function approveSeller(req, res) {
    try {
        const id = getParam(req.params.id);
        const parsed = idParamSchema.safeParse({ id });
        if (!parsed.success) {
            errorResponse(res, "Invalid user ID format", 400, parsed.error.flatten());
            return;
        }
        const oid = toObjectId(id);
        if (!oid) {
            errorResponse(res, "Invalid user ID format", 400);
            return;
        }
        const now = new Date();
        const adminOid = toObjectId(req.user?.id) ?? undefined;
        const users = getCollection("users");
        const user = await users.findOneAndUpdate({ _id: oid }, {
            $set: {
                role: "seller",
                isSellerApproved: true,
                sellerApplicationStatus: "approved",
                sellerStatus: "approved",
                updatedAt: now,
            },
        }, { returnDocument: "after", projection: { passwordHash: 0 } });
        if (!user) {
            notFoundResponse(res, "User not found");
            return;
        }
        // Keep sellerApplications audit log in sync
        const applications = getCollection("sellerApplications");
        await applications.updateMany({ userId: oid, status: "pending" }, {
            $set: {
                status: "approved",
                reviewedBy: adminOid,
                reviewedAt: now,
                updatedAt: now,
            },
        });
        successResponse(res, user, "Seller approved successfully");
    }
    catch (error) {
        console.error("Approve seller error:", error);
        errorResponse(res, "Internal server error", 500);
    }
}
export async function rejectSeller(req, res) {
    try {
        const id = getParam(req.params.id);
        const parsed = idParamSchema.safeParse({ id });
        if (!parsed.success) {
            errorResponse(res, "Invalid user ID format", 400, parsed.error.flatten());
            return;
        }
        const bodyResult = rejectSellerSchema.safeParse(req.body ?? {});
        const reason = bodyResult.success ? bodyResult.data.reason : undefined;
        const oid = toObjectId(id);
        if (!oid) {
            errorResponse(res, "Invalid user ID format", 400);
            return;
        }
        const now = new Date();
        const adminOid = toObjectId(req.user?.id) ?? undefined;
        const users = getCollection("users");
        const user = await users.findOneAndUpdate({ _id: oid }, {
            $set: {
                sellerApplicationStatus: "rejected",
                sellerStatus: "rejected",
                isSellerApproved: false,
                updatedAt: now,
            },
        }, { returnDocument: "after", projection: { passwordHash: 0 } });
        if (!user) {
            notFoundResponse(res, "User not found");
            return;
        }
        // Keep sellerApplications audit log in sync
        const applications = getCollection("sellerApplications");
        await applications.updateMany({ userId: oid, status: "pending" }, {
            $set: {
                status: "rejected",
                reviewedBy: adminOid,
                reviewedAt: now,
                ...(reason ? { rejectionReason: reason } : {}),
                updatedAt: now,
            },
        });
        successResponse(res, user, "Seller application rejected");
    }
    catch (error) {
        console.error("Reject seller error:", error);
        errorResponse(res, "Internal server error", 500);
    }
}
export async function banOrUnbanUser(req, res) {
    try {
        const id = getParam(req.params.id);
        const parsed = idParamSchema.safeParse({ id });
        if (!parsed.success) {
            errorResponse(res, "Invalid user ID format", 400, parsed.error.flatten());
            return;
        }
        const bodyResult = banUserSchema.safeParse(req.body);
        if (!bodyResult.success) {
            errorResponse(res, "Validation failed", 400, bodyResult.error.flatten().fieldErrors);
            return;
        }
        const oid = toObjectId(id);
        if (!oid) {
            errorResponse(res, "Invalid user ID format", 400);
            return;
        }
        if (req.user?.id === id) {
            errorResponse(res, "Admins cannot ban their own account", 400);
            return;
        }
        const users = getCollection("users");
        const user = await users.findOneAndUpdate({ _id: oid }, { $set: { isBanned: bodyResult.data.isBanned, updatedAt: new Date() } }, { returnDocument: "after", projection: { passwordHash: 0 } });
        if (!user) {
            notFoundResponse(res, "User not found");
            return;
        }
        successResponse(res, user, bodyResult.data.isBanned ? "User banned successfully" : "User unbanned successfully");
    }
    catch (error) {
        console.error("Ban/unban user error:", error);
        errorResponse(res, "Internal server error", 500);
    }
}
export async function promoteToSeller(req, res) {
    return approveSeller(req, res);
}
export async function updateUserRole(req, res) {
    try {
        const id = getParam(req.params.id);
        const parsed = idParamSchema.safeParse({ id });
        if (!parsed.success) {
            errorResponse(res, "Invalid user ID format", 400, parsed.error.flatten());
            return;
        }
        const oid = toObjectId(id);
        if (!oid) {
            errorResponse(res, "Invalid user ID format", 400);
            return;
        }
        const roleBody = updateRoleSchema.safeParse(req.body);
        if (!roleBody.success) {
            errorResponse(res, "Invalid role value", 400);
            return;
        }
        const newRole = roleBody.data.role;
        const updateFields = {
            role: newRole,
            updatedAt: new Date(),
        };
        if (newRole === "seller") {
            updateFields.isSellerApproved = true;
            updateFields.sellerApplicationStatus = "approved";
            updateFields.sellerStatus = "approved";
        }
        const users = getCollection("users");
        const user = await users.findOneAndUpdate({ _id: oid }, { $set: updateFields }, { returnDocument: "after", projection: { passwordHash: 0 } });
        if (!user) {
            notFoundResponse(res, "User not found");
            return;
        }
        successResponse(res, user, "User role updated successfully");
    }
    catch (error) {
        console.error("Update user role error:", error);
        errorResponse(res, "Internal server error", 500);
    }
}
//# sourceMappingURL=User.controller.js.map