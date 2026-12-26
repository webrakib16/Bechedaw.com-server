import { ObjectId } from "mongodb";
import { getCollection, toObjectId } from "../../../config/Database.js";
import type { INotification, NotificationType } from "../Models/Notification.js";

export type CreateNotificationInput = {
  recipientId: ObjectId | string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
  metadata?: Record<string, unknown>;
};

type NotificationPayload = Omit<CreateNotificationInput, "recipientId">;

function buildNotification(
  recipientId: ObjectId,
  payload: NotificationPayload,
  now: Date
): INotification {
  return {
    recipientId,
    type: payload.type,
    title: payload.title,
    message: payload.message,
    ...(payload.link ? { link: payload.link } : {}),
    ...(payload.metadata ? { metadata: payload.metadata } : {}),
    isRead: false,
    readAt: null,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Create a single in-app notification. Notification failures are logged but
 * never fail the primary business operation that triggered them.
 */
export async function createNotification(
  input: CreateNotificationInput
): Promise<void> {
  try {
    const recipientId = toObjectId(input.recipientId);
    if (!recipientId) return;
    const now = new Date();
    await getCollection<INotification>("notifications").insertOne(
      buildNotification(recipientId, input, now)
    );
  } catch (error) {
    console.error("Create notification error:", error);
  }
}

/**
 * Create the same notification for many recipients (e.g. wishlisted users
 * when a listing price drops). Duplicate recipients are de-duplicated.
 */
export async function createNotificationsForRecipients(
  recipientIds: Array<ObjectId | string>,
  payload: NotificationPayload
): Promise<void> {
  try {
    const uniqueIds = new Map<string, ObjectId>();
    for (const rawId of recipientIds) {
      const oid = toObjectId(rawId);
      if (oid) uniqueIds.set(oid.toString(), oid);
    }
    if (uniqueIds.size === 0) return;

    const now = new Date();
    const docs = [...uniqueIds.values()].map((recipientId) =>
      buildNotification(recipientId, payload, now)
    );
    await getCollection<INotification>("notifications").insertMany(docs);
  } catch (error) {
    console.error("Bulk create notifications error:", error);
  }
}
