import { Request, Response } from "express";
import type { Filter } from "mongodb";
import {
  updateProfileSchema,
  sellerApplicationSchema,
  rejectSellerSchema,
  banUserSchema,
  updateRoleSchema,
  idParamSchema,
} from "../validation/user.validation.js";
import type { IUser } from "../Models/User.js";
import type { ISellerApplication } from "../Models/SellerApplication.js";
import type { IListing } from "../../listings/Models/Listing.js";
import type { IOrder } from "../../orders/Models/Order.js";
import type { IReview } from "../../reviews/Models/Review.js";
import type { IInquiry } from "../../inquiries/Models/Inquiry.js";
import { getCollection, toObjectId } from "../../../config/Database.js";
import { getParam, getQueryString } from "../../../utils/params.js";
import { errorResponse, notFoundResponse, successResponse } from "../../../utils/apiResponse.js";
import { createNotification } from "../../notifications/services/Notification.service.js";

const USER_SORT_FIELDS = new Set(["createdAt", "name", "email", "role"]);

export async function getMe(req: Request, res: Response): Promise<void> {
  try {
    const oid = toObjectId(req.user?.id);
    if (!oid) {
      errorResponse(res, "Unauthorized", 401);
      return;
    }

    const users = getCollection<IUser>("users");
    const user = await users.findOne({ _id: oid }, { projection: { passwordHash: 0 } });
    if (!user) {
      notFoundResponse(res, "User not found");
      return;
    }

    successResponse(res, user, "Profile fetched successfully");
  } catch (error) {
    console.error("Get profile error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function updateProfile(req: Request, res: Response): Promise<void> {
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

    const updates: Record<string, unknown> = {
      ...result.data,
      updatedAt: new Date(),
    };
    if (result.data.profileImage && !result.data.avatar) {
      updates.avatar = result.data.profileImage;
    }
    if (result.data.avatar && !result.data.profileImage) {
      updates.profileImage = result.data.avatar;
    }

    const users = getCollection<IUser>("users");
    const user = await users.findOneAndUpdate(
      { _id: oid },
      { $set: updates },
      { returnDocument: "after", projection: { passwordHash: 0 } }
    );

    if (!user) {
      notFoundResponse(res, "User not found");
      return;
    }

    successResponse(res, user, "Profile updated successfully");
  } catch (error) {
    console.error("Update profile error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function getMySellerApplication(req: Request, res: Response): Promise<void> {
  try {
    const oid = toObjectId(req.user?.id);
    if (!oid) {
      errorResponse(res, "Unauthorized", 401);
      return;
    }

    const applications = getCollection<ISellerApplication>("sellerApplications");
    const application = await applications.findOne(
      { userId: oid },
      { sort: { createdAt: -1 } }
    );

    successResponse(res, application, "Seller application status fetched");
  } catch (error) {
    console.error("Get seller application error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function submitSellerApplication(req: Request, res: Response): Promise<void> {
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

    const users = getCollection<IUser>("users");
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

    const applications = getCollection<ISellerApplication>("sellerApplications");
    const pendingApp = await applications.findOne({ userId: oid, status: "pending" });
    if (pendingApp) {
      errorResponse(res, "You already have a pending seller application", 409);
      return;
    }

    const businessDescription =
      result.data.businessDescription ?? result.data.description ?? "";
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

    await users.updateOne(
      { _id: oid },
      {
        $set: {
          businessName: result.data.businessName,
          businessDescription,
          sellerApplicationStatus: "pending",
          sellerStatus: "pending",
          isSellerApproved: false,
          updatedAt: now,
        },
      }
    );

    const created = await applications.findOne({ _id: insertResult.insertedId });
    successResponse(res, created, "Seller application submitted successfully", 201);
  } catch (error) {
    console.error("Seller application error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function getAllUsers(req: Request, res: Response): Promise<void> {
  try {
    const page = Math.max(1, Number(getQueryString(req.query.page) ?? 1));
    const limit = Math.min(100, Math.max(1, Number(getQueryString(req.query.limit) ?? 20)));
    const rawSort = getQueryString(req.query.sort) ?? "createdAt";
    const sortField = USER_SORT_FIELDS.has(rawSort) ? rawSort : "createdAt";
    const sortOrder = getQueryString(req.query.order) === "asc" ? 1 : -1;
    const role = getQueryString(req.query.role);
    const status = getQueryString(req.query.status);
    const search = getQueryString(req.query.search);

    const filter: Filter<IUser> = {};
    if (role === "user" || role === "seller" || role === "admin") {
      filter.role = role;
    }
    if (
      status === "none" ||
      status === "pending" ||
      status === "approved" ||
      status === "rejected"
    ) {
      filter.$or = [{ sellerStatus: status }, { sellerApplicationStatus: status }];
    }
    if (search) {
      const regex = { $regex: search, $options: "i" };
      const searchCond = [{ name: regex }, { email: regex }];
      if (filter.$or) {
        filter.$and = [{ $or: filter.$or }, { $or: searchCond }];
        delete filter.$or;
      } else {
        filter.$or = searchCond;
      }
    }

    const users = getCollection<IUser>("users");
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

    successResponse(
      res,
      {
        items: docs,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
      "Users fetched successfully"
    );
  } catch (error) {
    console.error("Get users error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function getSellerApplications(req: Request, res: Response): Promise<void> {
  try {
    const page = Math.max(1, Number(getQueryString(req.query.page) ?? 1));
    const limit = Math.min(100, Math.max(1, Number(getQueryString(req.query.limit) ?? 20)));
    const status = getQueryString(req.query.status);

    const filter: Filter<ISellerApplication> = {};
    if (status === "pending" || status === "approved" || status === "rejected") {
      filter.status = status;
    }

    const applications = getCollection<ISellerApplication>("sellerApplications");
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

    successResponse(
      res,
      {
        items,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
      "Seller applications fetched successfully"
    );
  } catch (error) {
    console.error("Get seller applications error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function approveSeller(req: Request, res: Response): Promise<void> {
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
    const users = getCollection<IUser>("users");
    const user = await users.findOneAndUpdate(
      { _id: oid },
      {
        $set: {
          role: "seller",
          isSellerApproved: true,
          sellerApplicationStatus: "approved",
          sellerStatus: "approved",
          updatedAt: now,
        },
      },
      { returnDocument: "after", projection: { passwordHash: 0 } }
    );

    if (!user) {
      notFoundResponse(res, "User not found");
      return;
    }

    // Keep sellerApplications audit log in sync
    const applications = getCollection<ISellerApplication>("sellerApplications");
    await applications.updateMany(
      { userId: oid, status: "pending" },
      {
        $set: {
          status: "approved",
          reviewedBy: adminOid,
          reviewedAt: now,
          updatedAt: now,
        },
      }
    );

    await createNotification({
      recipientId: oid,
      type: "seller-approved",
      title: "Seller application approved",
      message:
        "Your seller application was approved. You can now create listings and access your seller dashboard.",
      link: "/dashboard/seller",
    });

    successResponse(res, user, "Seller approved successfully");
  } catch (error) {
    console.error("Approve seller error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function rejectSeller(req: Request, res: Response): Promise<void> {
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
    const users = getCollection<IUser>("users");

    const target = await users.findOne(
      { _id: oid },
      { projection: { role: 1 } }
    );
    if (!target) {
      notFoundResponse(res, "User not found");
      return;
    }
    if (target.role === "admin") {
      errorResponse(res, "Admin accounts cannot be rejected as sellers", 400);
      return;
    }

    const user = await users.findOneAndUpdate(
      { _id: oid },
      {
        $set: {
          // Rejected applicants remain regular users and can re-apply later.
          role: "user",
          sellerApplicationStatus: "rejected",
          sellerStatus: "rejected",
          isSellerApproved: false,
          updatedAt: now,
        },
      },
      { returnDocument: "after", projection: { passwordHash: 0 } }
    );

    if (!user) {
      notFoundResponse(res, "User not found");
      return;
    }

    // Keep sellerApplications audit log in sync
    const applications = getCollection<ISellerApplication>("sellerApplications");
    await applications.updateMany(
      { userId: oid, status: "pending" },
      {
        $set: {
          status: "rejected",
          reviewedBy: adminOid,
          reviewedAt: now,
          ...(reason ? { rejectionReason: reason } : {}),
          updatedAt: now,
        },
      }
    );

    await createNotification({
      recipientId: oid,
      type: "seller-rejected",
      title: "Seller application rejected",
      message: reason
        ? `Your seller application was rejected. Reason: ${reason}`
        : "Your seller application was rejected. You can update your details and apply again at any time.",
      link: "/dashboard/user/become-seller",
      metadata: reason ? { reason } : undefined,
    });

    successResponse(res, user, "Seller application rejected");
  } catch (error) {
    console.error("Reject seller error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function banOrUnbanUser(req: Request, res: Response): Promise<void> {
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

    const users = getCollection<IUser>("users");
    const user = await users.findOneAndUpdate(
      { _id: oid },
      { $set: { isBanned: bodyResult.data.isBanned, updatedAt: new Date() } },
      { returnDocument: "after", projection: { passwordHash: 0 } }
    );

    if (!user) {
      notFoundResponse(res, "User not found");
      return;
    }

    successResponse(
      res,
      user,
      bodyResult.data.isBanned ? "User banned successfully" : "User unbanned successfully"
    );
  } catch (error) {
    console.error("Ban/unban user error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function promoteToSeller(req: Request, res: Response): Promise<void> {
  return approveSeller(req, res);
}

export async function updateUserRole(req: Request, res: Response): Promise<void> {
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
    const updateFields: Partial<IUser> = {
      role: newRole,
      updatedAt: new Date(),
    };
    if (newRole === "seller") {
      updateFields.isSellerApproved = true;
      updateFields.sellerApplicationStatus = "approved";
      updateFields.sellerStatus = "approved";
    }

    const users = getCollection<IUser>("users");
    const user = await users.findOneAndUpdate(
      { _id: oid },
      { $set: updateFields },
      { returnDocument: "after", projection: { passwordHash: 0 } }
    );

    if (!user) {
      notFoundResponse(res, "User not found");
      return;
    }

    successResponse(res, user, "User role updated successfully");
  } catch (error) {
    console.error("Update user role error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function getPublicSellerProfile(req: Request, res: Response): Promise<void> {
  try {
    const id = getParam(req.params.id);
    const oid = toObjectId(id);
    if (!oid) {
      errorResponse(res, "Invalid seller ID format", 400);
      return;
    }

    const user = await getCollection<IUser>("users").findOne(
      { _id: oid, isBanned: { $ne: true } },
      {
        projection: {
          name: 1,
          businessName: 1,
          businessDescription: 1,
          avatar: 1,
          profileImage: 1,
          address: 1,
          isSellerApproved: 1,
          sellerStatus: 1,
          sellerApplicationStatus: 1,
          createdAt: 1,
        },
      }
    );

    if (!user) {
      notFoundResponse(res, "Seller profile not found");
      return;
    }

    const listingsCol = getCollection<IListing>("listings");
    const [activeListings, activeCount, completedOrders, reviewAgg, recentReviews, inquiryDocs] =
      await Promise.all([
        listingsCol
          .find({ sellerId: oid, status: { $in: ["approved", "active"] } })
          .sort({ createdAt: -1 })
          .limit(24)
          .toArray(),
        listingsCol.countDocuments({
          sellerId: oid,
          status: { $in: ["approved", "active"] },
        }),
        getCollection<IOrder>("orders").countDocuments({
          sellerId: oid,
          status: "delivered",
        }),
        getCollection<IReview>("reviews")
          .aggregate<{ avgRating: number; count: number }>([
            { $match: { sellerId: oid } },
            { $group: { _id: null, avgRating: { $avg: "$rating" }, count: { $sum: 1 } } },
          ])
          .toArray(),
        getCollection<IReview>("reviews")
          .find({ sellerId: oid })
          .sort({ createdAt: -1 })
          .limit(10)
          .toArray(),
        getCollection<IInquiry>("inquiries")
          .find({ sellerId: oid }, { projection: { status: 1, createdAt: 1, repliedAt: 1 } })
          .toArray(),
      ]);

    const answered = inquiryDocs.filter(
      (i) => i.status === "answered" && i.repliedAt instanceof Date
    );
    const responseRate =
      inquiryDocs.length > 0 ? Math.round((answered.length / inquiryDocs.length) * 100) : null;
    const responseTimeHours =
      answered.length > 0
        ? Math.round(
            (answered.reduce(
              (sum, i) =>
                sum + Math.max(0, (i.repliedAt!.getTime() - i.createdAt.getTime()) / (1000 * 60 * 60)),
              0
            ) /
              answered.length) *
              10
          ) / 10
        : null;

    const isVerified = Boolean(
      user.isSellerApproved ||
        user.sellerStatus === "approved" ||
        user.sellerApplicationStatus === "approved"
    );

    successResponse(
      res,
      {
        seller: {
          id: user._id.toString(),
          name: user.name,
          businessName: user.businessName ?? user.name,
          businessDescription: user.businessDescription ?? "",
          profileImage: user.profileImage ?? user.avatar ?? "",
          location: user.address ?? "Bangladesh",
          sellerStatus: user.sellerStatus ?? user.sellerApplicationStatus ?? "none",
          isVerified,
          memberSince: user.createdAt,
        },
        stats: {
          isVerified,
          averageRating:
            reviewAgg[0] && reviewAgg[0].count > 0
              ? Math.round(reviewAgg[0].avgRating * 10) / 10
              : null,
          reviewCount: reviewAgg[0]?.count ?? 0,
          completedOrders,
          activeListings: activeCount,
          responseRate,
          responseTimeHours,
        },
        listings: activeListings,
        reviews: recentReviews,
      },
      "Seller profile fetched successfully"
    );
  } catch (error) {
    console.error("Get public seller profile error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}
