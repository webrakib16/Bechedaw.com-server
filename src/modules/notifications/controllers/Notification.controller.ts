import type { Request, Response } from "express";
import { getCollection, toObjectId } from "../../../config/Database.js";
import { getParam, getQueryString } from "../../../utils/params.js";
import {
  errorResponse,
  notFoundResponse,
  successResponse,
} from "../../../utils/apiResponse.js";
import type { INotification } from "../Models/Notification.js";

export async function getMyNotifications(req: Request, res: Response): Promise<void> {
  try {
    const recipientId = toObjectId(req.user?.id);
    if (!recipientId) {
      errorResponse(res, "Unauthorized", 401);
      return;
    }

    const rawPage = Number(getQueryString(req.query.page) ?? 1);
    const rawLimit = Number(getQueryString(req.query.limit) ?? 20);
    const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
    const limit =
      Number.isFinite(rawLimit) && rawLimit >= 1
        ? Math.min(50, Math.floor(rawLimit))
        : 20;
    const skip = (page - 1) * limit;

    const notifications = getCollection<INotification>("notifications");
    const [items, total, unreadCount] = await Promise.all([
      notifications
        .find({ recipientId })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .toArray(),
      notifications.countDocuments({ recipientId }),
      notifications.countDocuments({ recipientId, isRead: false }),
    ]);

    successResponse(
      res,
      {
        items,
        unreadCount,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
      "Notifications fetched successfully"
    );
  } catch (error) {
    console.error("Get notifications error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function markNotificationRead(req: Request, res: Response): Promise<void> {
  try {
    const recipientId = toObjectId(req.user?.id);
    if (!recipientId) {
      errorResponse(res, "Unauthorized", 401);
      return;
    }

    const notificationId = toObjectId(getParam(req.params.id));
    if (!notificationId) {
      errorResponse(res, "Invalid notification ID format", 400);
      return;
    }

    const now = new Date();
    const updated = await getCollection<INotification>("notifications").findOneAndUpdate(
      { _id: notificationId, recipientId },
      { $set: { isRead: true, readAt: now, updatedAt: now } },
      { returnDocument: "after" }
    );

    if (!updated) {
      notFoundResponse(res, "Notification not found");
      return;
    }

    successResponse(res, updated, "Notification marked as read");
  } catch (error) {
    console.error("Mark notification read error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function markAllNotificationsRead(req: Request, res: Response): Promise<void> {
  try {
    const recipientId = toObjectId(req.user?.id);
    if (!recipientId) {
      errorResponse(res, "Unauthorized", 401);
      return;
    }

    const now = new Date();
    const result = await getCollection<INotification>("notifications").updateMany(
      { recipientId, isRead: false },
      { $set: { isRead: true, readAt: now, updatedAt: now } }
    );

    successResponse(
      res,
      { modifiedCount: result.modifiedCount },
      "All notifications marked as read"
    );
  } catch (error) {
    console.error("Mark all notifications read error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}
