import { Request, Response } from "express";
import { ObjectId } from "mongodb";
import { toggleFavoriteSchema } from "../validation/favorite.validation.js";
import type { IFavorite } from "../Models/Favorite.js";
import type { IListing } from "../../listings/Models/Listing.js";
import type { ICategory } from "../../categories/Models/Category.js";
import type { IUser } from "../../users/Models/User.js";
import { getCollection, toObjectId } from "../../../config/Database.js";
import { getQueryString } from "../../../utils/params.js";
import { errorResponse, notFoundResponse, successResponse } from "../../../utils/apiResponse.js";

export async function toggleFavorite(req: Request, res: Response): Promise<void> {
  try {
    const result = toggleFavoriteSchema.safeParse(req.body);
    if (!result.success) {
      errorResponse(res, "Validation failed", 400, result.error.flatten().fieldErrors);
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

    const favoritesCollection = getCollection<IFavorite>("favorites");
    const existingFavorite = await favoritesCollection.findOne({
      userId: userOid,
      listingId: listingOid,
    });

    if (existingFavorite) {
      await favoritesCollection.deleteOne({ userId: userOid, listingId: listingOid });
      successResponse(res, { favorited: false }, "Removed from favorites");
    } else {
      await favoritesCollection.insertOne({
        userId: userOid,
        listingId: listingOid,
        createdAt: new Date(),
      });
      successResponse(res, { favorited: true }, "Added to favorites", 201);
    }
  } catch (error) {
    console.error("Toggle favorite error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function getUserFavorites(req: Request, res: Response): Promise<void> {
  try {
    const page = Math.max(1, Number(getQueryString(req.query.page) ?? 1));
    const limit = Math.min(100, Math.max(1, Number(getQueryString(req.query.limit) ?? 20)));
    const userOid = toObjectId(req.user?.id);
    if (!userOid) {
      errorResponse(res, "Unauthorized", 401);
      return;
    }

    const favoritesCollection = getCollection<IFavorite>("favorites");
    const skip = (page - 1) * limit;

    const favoriteDocs = (await favoritesCollection
      .aggregate([
        { $match: { userId: userOid } },
        { $sort: { createdAt: -1 } },
        { $skip: skip },
        { $limit: limit },
        {
          $lookup: {
            from: "listings",
            localField: "listingId",
            foreignField: "_id",
            as: "listing",
          },
        },
        { $unwind: { path: "$listing", preserveNullAndEmptyArrays: true } },
        {
          $project: {
            favoriteId: "$_id",
            createdAt: 1,
            listingId: 1,
            listing: 1,
          },
        },
      ])
      .toArray()) as {
      favoriteId?: ObjectId;
      createdAt?: Date;
      listingId?: ObjectId;
      listing?: (IListing & { _id?: ObjectId }) | null;
    }[];

    const total = await favoritesCollection.countDocuments({ userId: userOid });

    const listings = favoriteDocs
      .map((favorite) => favorite.listing)
      .filter(
        (listing): listing is IListing & { _id?: ObjectId } =>
          Boolean(listing?._id)
      );

    const categoryIds = [
      ...new Set(listings.map((listing) => listing.categoryId.toString())),
    ]
      .map((id) => toObjectId(id))
      .filter((id): id is ObjectId => id !== null);
    const sellerIds = [
      ...new Set(listings.map((listing) => listing.sellerId.toString())),
    ]
      .map((id) => toObjectId(id))
      .filter((id): id is ObjectId => id !== null);

    const [categories, sellers] = await Promise.all([
      categoryIds.length > 0
        ? getCollection<ICategory>("categories")
            .find(
              { _id: { $in: categoryIds } },
              { projection: { name: 1, slug: 1 } }
            )
            .toArray()
        : [],
      sellerIds.length > 0
        ? getCollection<IUser>("users")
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

    const items = favoriteDocs.map((favorite) => {
      if (!favorite.listing) return favorite;
      const listing = favorite.listing;
      return {
        ...favorite,
        listing: {
          ...listing,
          categoryId:
            categoryMap.get(listing.categoryId.toString()) ??
            listing.categoryId,
          sellerId:
            sellerMap.get(listing.sellerId.toString()) ?? listing.sellerId,
        },
      };
    });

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
      "Favorites fetched successfully"
    );
  } catch (error) {
    console.error("Get favorites error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}
