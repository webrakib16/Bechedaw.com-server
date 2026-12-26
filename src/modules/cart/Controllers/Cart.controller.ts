import { Request, Response } from "express";
import { ObjectId, type WithId } from "mongodb";
import {
  addToCartSchema,
  cartListingParamSchema,
} from "../validation/cart.validation.js";
import type { ICartItem } from "../Models/CartItem.js";
import type { IListing } from "../../listings/Models/Listing.js";
import type { ICategory } from "../../categories/Models/Category.js";
import type { IUser } from "../../users/Models/User.js";
import { getCollection, toObjectId } from "../../../config/Database.js";
import { getParam } from "../../../utils/params.js";
import {
  errorResponse,
  notFoundResponse,
  successResponse,
} from "../../../utils/apiResponse.js";

/* Type to populate cart listings */
type PopulatedCartListing = Omit<IListing, "categoryId" | "sellerId"> & {
  _id: ObjectId;
  categoryId: Partial<ICategory> | ObjectId;
  sellerId: Partial<IUser> | ObjectId;
};

async function populateCartListings(
  listings: WithId<IListing>[]
): Promise<PopulatedCartListing[]> {
  if (listings.length === 0) return [];

  const categoriesCollection = getCollection<ICategory>("categories");
  const usersCollection = getCollection<IUser>("users");

  const categoryIds = [
    ...new Set(listings.map((listing) => listing.categoryId.toString())),
  ]
    .map((id) => toObjectId(id))
    .filter((id): id is ObjectId => Boolean(id));
  const sellerIds = [
    ...new Set(listings.map((listing) => listing.sellerId.toString())),
  ]
    .map((id) => toObjectId(id))
    .filter((id): id is ObjectId => Boolean(id));

  const [categories, sellers] = await Promise.all([
    categoryIds.length > 0
      ? categoriesCollection
        .find(
          { _id: { $in: categoryIds } },
          { projection: { name: 1, slug: 1 } }
        )
        .toArray()
      : [],
    sellerIds.length > 0
      ? usersCollection
        .find(
          { _id: { $in: sellerIds } },
          {
            projection: {
              name: 1,
              profileImage: 1,
              avatar: 1,
              businessName: 1,
              businessDescription: 1,
            },
          }
        )
        .toArray()
      : [],
  ]);

  const categoryMap = new Map(
    categories.map((category) => [category._id.toString(), category])
  );
  const sellerMap = new Map(
    sellers.map((seller) => [seller._id.toString(), seller])
  );

  return listings.map((listing) => ({
    ...listing,
    categoryId:
      categoryMap.get(listing.categoryId.toString()) ?? listing.categoryId,
    sellerId: sellerMap.get(listing.sellerId.toString()) ?? listing.sellerId,
  }));
}

async function buildCartPayload(userId: ObjectId) {
  const cartCollection = getCollection<ICartItem>("cart_items");
  const listingsCollection = getCollection<IListing>("listings");

  const cartItems = await cartCollection
    .find({ userId })
    .sort({ createdAt: -1 })
    .toArray();

  if (cartItems.length === 0) {
    return { items: [], summary: { itemCount: 0, subtotal: 0 } };
  }

  const listingIds = cartItems
    .map((item) => item.listingId)
    .filter((id): id is ObjectId => id instanceof ObjectId);
  const listingDocs = await listingsCollection
    .find({ _id: { $in: listingIds } })
    .toArray();
  const populatedListings = await populateCartListings(listingDocs);
  const listingMap = new Map(
    populatedListings.map((listing) => [listing._id.toString(), listing])
  );

  const items = cartItems
    .map((item) => {
      const listing = listingMap.get(item.listingId.toString());
      if (!listing) return null;
      return {
        _id: item._id,
        listingId: item.listingId,
        quantity: item.quantity,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
        listing,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  const subtotal = items.reduce(
    (total, item) => total + item.listing.price * item.quantity,
    0
  );

  return {
    items,
    summary: { itemCount: items.length, subtotal },
  };
}

export async function getCart(req: Request, res: Response): Promise<void> {
  try {
    const userOid = toObjectId(req.user?.id);
    if (!userOid) {
      errorResponse(res, "Unauthorized", 401);
      return;
    }

    const payload = await buildCartPayload(userOid);
    successResponse(res, payload, "Cart fetched successfully");
  } catch (error) {
    console.error("Get cart error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function addToCart(req: Request, res: Response): Promise<void> {
  try {
    const result = addToCartSchema.safeParse(req.body);
    if (!result.success) {
      errorResponse(
        res,
        "Validation failed",
        400,
        result.error.flatten().fieldErrors
      );
      return;
    }

    const userOid = toObjectId(req.user?.id);
    if (!userOid) {
      errorResponse(res, "Unauthorized", 401);
      return;
    }

    const listingOid = toObjectId(result.data.listingId);
    if (!listingOid) {
      errorResponse(res, "Invalid listing ID format", 400);
      return;
    }

    const listingsCollection = getCollection<IListing>("listings");
    const listing = await listingsCollection.findOne({ _id: listingOid });
    if (!listing) {
      notFoundResponse(res, "Listing not found");
      return;
    }

    if (listing.status !== "approved" && listing.status !== "active") {
      errorResponse(res, "Listing is not available for purchase", 400);
      return;
    }

    if (listing.sellerId.toString() === userOid.toString()) {
      errorResponse(res, "You cannot add your own listing to cart", 400);
      return;
    }

    const cartCollection = getCollection<ICartItem>("cart_items");
    const existing = await cartCollection.findOne({
      userId: userOid,
      listingId: listingOid,
    });

    if (existing) {
      const payload = await buildCartPayload(userOid);
      successResponse(res, payload, "Already in cart");
      return;
    }

    const now = new Date();
    await cartCollection.insertOne({
      userId: userOid,
      listingId: listingOid,
      quantity: 1,
      createdAt: now,
      updatedAt: now,
    });

    const payload = await buildCartPayload(userOid);
    successResponse(res, payload, "Added to cart", 201);
  } catch (error) {
    console.error("Add to cart error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function removeFromCart(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const params = cartListingParamSchema.safeParse({
      listingId: getParam(req.params.listingId),
    });
    if (!params.success) {
      errorResponse(res, "Invalid listing ID format", 400);
      return;
    }

    const userOid = toObjectId(req.user?.id);
    if (!userOid) {
      errorResponse(res, "Unauthorized", 401);
      return;
    }

    const listingOid = toObjectId(params.data.listingId);
    if (!listingOid) {
      errorResponse(res, "Invalid listing ID format", 400);
      return;
    }

    const cartCollection = getCollection<ICartItem>("cart_items");
    const deleteResult = await cartCollection.deleteOne({
      userId: userOid,
      listingId: listingOid,
    });

    if (deleteResult.deletedCount === 0) {
      notFoundResponse(res, "Item not found in cart");
      return;
    }

    const payload = await buildCartPayload(userOid);
    successResponse(res, payload, "Removed from cart");
  } catch (error) {
    console.error("Remove from cart error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function clearCart(req: Request, res: Response): Promise<void> {
  try {
    const userOid = toObjectId(req.user?.id);
    if (!userOid) {
      errorResponse(res, "Unauthorized", 401);
      return;
    }

    const cartCollection = getCollection<ICartItem>("cart_items");
    await cartCollection.deleteMany({ userId: userOid });

    successResponse(
      res,
      { items: [], summary: { itemCount: 0, subtotal: 0 } },
      "Cart cleared"
    );
  } catch (error) {
    console.error("Clear cart error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}
