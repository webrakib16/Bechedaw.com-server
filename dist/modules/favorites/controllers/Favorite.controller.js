import { toggleFavoriteSchema } from "../validation/favorite.validation";
import { getCollection, toObjectId } from "../../../config/Database";
import { getQueryString } from "../../../utils/params";
import { errorResponse, notFoundResponse, successResponse } from "../../../utils/apiResponse";
export async function toggleFavorite(req, res) {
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
        const listingsCollection = getCollection("listings");
        const listing = await listingsCollection.findOne({ _id: listingOid });
        if (!listing) {
            notFoundResponse(res, "Listing not found");
            return;
        }
        const favoritesCollection = getCollection("favorites");
        const existingFavorite = await favoritesCollection.findOne({
            userId: userOid,
            listingId: listingOid,
        });
        if (existingFavorite) {
            await favoritesCollection.deleteOne({ userId: userOid, listingId: listingOid });
            successResponse(res, { favorited: false }, "Removed from favorites");
        }
        else {
            await favoritesCollection.insertOne({
                userId: userOid,
                listingId: listingOid,
                createdAt: new Date(),
            });
            successResponse(res, { favorited: true }, "Added to favorites", 201);
        }
    }
    catch (error) {
        console.error("Toggle favorite error:", error);
        errorResponse(res, "Internal server error", 500);
    }
}
export async function getUserFavorites(req, res) {
    try {
        const page = Math.max(1, Number(getQueryString(req.query.page) ?? 1));
        const limit = Math.min(100, Math.max(1, Number(getQueryString(req.query.limit) ?? 20)));
        const userOid = toObjectId(req.user?.id);
        if (!userOid) {
            errorResponse(res, "Unauthorized", 401);
            return;
        }
        const favoritesCollection = getCollection("favorites");
        const skip = (page - 1) * limit;
        const [items, total] = await Promise.all([
            favoritesCollection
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
                .toArray(),
            favoritesCollection.countDocuments({ userId: userOid }),
        ]);
        successResponse(res, {
            items,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        }, "Favorites fetched successfully");
    }
    catch (error) {
        console.error("Get favorites error:", error);
        errorResponse(res, "Internal server error", 500);
    }
}
//# sourceMappingURL=Favorite.controller.js.map