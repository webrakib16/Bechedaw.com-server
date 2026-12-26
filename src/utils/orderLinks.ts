import { ObjectId } from "mongodb";
import { getCollection } from "../config/Database.js";
import type { IUser } from "../modules/users/Models/User.js";

/**
 * Pick the correct dashboard order-detail route for a recipient, since sellers
 * can also act as buyers and have their purchase history under the seller area.
 */
export async function getOrderLinkForUser(
  userId: ObjectId,
  orderId: ObjectId | string
): Promise<string> {
  try {
    const user = await getCollection<IUser>("users").findOne(
      { _id: userId },
      { projection: { role: 1 } }
    );
    if (user?.role === "seller") return `/dashboard/seller/purchases/${orderId}`;
    if (user?.role === "admin") return "/dashboard/admin/orders";
    return `/dashboard/user/orders/${orderId}`;
  } catch {
    return `/dashboard/user/orders/${orderId}`;
  }
}
