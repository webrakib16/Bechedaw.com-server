import { Request, Response } from "express";
import { ObjectId, type Filter, type Sort, type WithId } from "mongodb";
import { z } from "zod";
import { listingCreateSchema, listingUpdateSchema, idParamSchema } from "../validation/listing.validation";
import type { IListing } from "../Models/Listing";
import type { ICategory } from "../../categories/Models/Category";
import type { IUser } from "../../users/Models/User";
import type { IOrder } from "../../orders/Models/Order";
import type { IReview } from "../../reviews/Models/Review";
import type { IInquiry } from "../../inquiries/Models/Inquiry";
import { getCollection, toObjectId } from "../../../config/Database";
import { getParam, getQueryString } from "../../../utils/params";
import { errorResponse, notFoundResponse, successResponse } from "../../../utils/apiResponse";

const CONDITIONS = ["new", "like-new", "used", "refurbished"] as const;
type ListingCondition = IListing["condition"];
function isCondition(value: string): value is ListingCondition {
  return (CONDITIONS as readonly string[]).includes(value);
}

const STATUSES = ["pending", "approved", "rejected", "sold", "active"] as const;
type ListingStatus = IListing["status"];
function isListingStatus(value: string): value is ListingStatus {
  return (STATUSES as readonly string[]).includes(value);
}

const rejectListingSchema = z.object({
  reason: z.string().max(500).optional(),
});

const featureListingSchema = z.object({
  isFeatured: z.boolean(),
});

function resolveSort(rawSort?: string, rawOrder?: string): Sort {
  const dir = rawOrder === "asc" ? 1 : -1;
  switch (rawSort) {
    case "price_asc":
      return { price: 1 };
    case "price_desc":
      return { price: -1 };
    case "price":
      return { price: dir };
    case "popular":
    case "views":
      return { views: -1, createdAt: -1 };
    case "newest":
    case "createdAt":
      return { createdAt: -1 };
    case "oldest":
      return { createdAt: 1 };
    default:
      return { createdAt: dir };
  }
}

interface PopulateOptions {
  sellerProjection?: Record<string, 1>;
  populateSeller?: boolean;
}

type PopulatedListing = Omit<WithId<IListing>, "categoryId" | "sellerId"> & {
  categoryId: Pick<ICategory, "name" | "slug"> | ObjectId;
  sellerId: Partial<IUser> | ObjectId;
};

async function populateListings(
  listings: WithId<IListing>[],
  options: PopulateOptions = {}
): Promise<PopulatedListing[]> {
  const categories = getCollection<ICategory>("categories");
  const users = getCollection<IUser>("users");

  const categoryIds = [
    ...new Set(listings.map((listing) => listing.categoryId.toString())),
  ].map((id) => new ObjectId(id));

  const categoryDocs =
    categoryIds.length > 0
      ? await categories
          .find({ _id: { $in: categoryIds } }, { projection: { name: 1, slug: 1 } })
          .toArray()
      : [];
  const categoryMap = new Map(categoryDocs.map((doc) => [doc._id.toString(), doc]));

  const populateSeller = options.populateSeller !== false;
  const sellerProjection = options.sellerProjection ?? {
    name: 1,
    avatar: 1,
    profileImage: 1,
    businessName: 1,
  };
  const sellerMap = new Map<string, Partial<IUser>>();

  if (populateSeller) {
    const sellerIds = [
      ...new Set(listings.map((listing) => listing.sellerId.toString())),
    ].map((id) => new ObjectId(id));
    const sellerDocs =
      sellerIds.length > 0
        ? await users
            .find({ _id: { $in: sellerIds } }, { projection: sellerProjection })
            .toArray()
        : [];
    for (const doc of sellerDocs) {
      sellerMap.set(doc._id.toString(), doc);
    }
  }

  return listings.map((listing) => {
    const category = categoryMap.get(listing.categoryId.toString());
    const seller = populateSeller ? sellerMap.get(listing.sellerId.toString()) : undefined;
    return {
      ...listing,
      categoryId: category ?? listing.categoryId,
      sellerId: seller ?? listing.sellerId,
    };
  });
}

/**
 * Challenge 2: Advanced Search, Filtering, Sorting & Pagination via MongoDB query operators.
 */
export async function getListings(req: Request, res: Response): Promise<void> {
  try {
    const page = Math.max(1, Number(getQueryString(req.query.page) ?? 1));
    const limit = Math.min(100, Math.max(1, Number(getQueryString(req.query.limit) ?? 12)));
    const sortSpec = resolveSort(
      getQueryString(req.query.sort),
      getQueryString(req.query.order)
    );
    const skip = (page - 1) * limit;

    const query: Filter<IListing> = {};

    const category = getQueryString(req.query.category);
    if (category && category !== "all") {
      const categoryId = toObjectId(category);
      if (categoryId) {
        query.categoryId = categoryId;
      } else {
        // Also allow human-friendly category slugs (e.g. "toys-games").
        const categoryDoc = await getCollection<ICategory>("categories").findOne({
          slug: category,
        });
        query.categoryId = categoryDoc?._id ?? new ObjectId("000000000000000000000000");
      }
    }

    const condition = getQueryString(req.query.condition);
    if (condition && isCondition(condition)) {
      query.condition = condition;
    }

    const minPriceStr = getQueryString(req.query.minPrice);
    const maxPriceStr = getQueryString(req.query.maxPrice);
    if (minPriceStr !== undefined || maxPriceStr !== undefined) {
      const priceFilter: { $gte?: number; $lte?: number } = {};
      if (minPriceStr !== undefined && !Number.isNaN(Number(minPriceStr))) {
        priceFilter.$gte = Number(minPriceStr);
      }
      if (maxPriceStr !== undefined && !Number.isNaN(Number(maxPriceStr))) {
        priceFilter.$lte = Number(maxPriceStr);
      }
      if (Object.keys(priceFilter).length > 0) {
        query.price = priceFilter;
      }
    }

    const location = getQueryString(req.query.location);
    if (location) {
      query.location = { $regex: location, $options: "i" };
    }

    const search = getQueryString(req.query.search);
    if (search) {
      const regex = { $regex: search, $options: "i" };
      query.$or = [{ title: regex }, { description: regex }];
    }

    const status = getQueryString(req.query.status);
    const isAdmin = req.user?.role === "admin";
    if (isAdmin && status && isListingStatus(status)) {
      query.status = status;
    } else if (isAdmin && status === "all") {
      // No status filter for admin requesting all
    } else {
      query.status = { $in: ["approved", "active"] };
    }

    if (getQueryString(req.query.featured) === "true") {
      query.isFeatured = true;
    }

    const listingsCollection = getCollection<IListing>("listings");
    const [docs, total] = await Promise.all([
      listingsCollection.find(query).sort(sortSpec).skip(skip).limit(limit).toArray(),
      listingsCollection.countDocuments(query),
    ]);

    const populated = await populateListings(docs);

    successResponse(
      res,
      {
        items: populated,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
      "Listings fetched successfully"
    );
  } catch (error) {
    console.error("Get listings error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function getFeaturedListings(_req: Request, res: Response): Promise<void> {
  try {
    const listingsCollection = getCollection<IListing>("listings");
    const docs = await listingsCollection
      .find({ isFeatured: true, status: { $in: ["approved", "active"] } })
      .sort({ createdAt: -1 })
      .limit(8)
      .toArray();

    const populated = await populateListings(docs);
    successResponse(res, populated, "Featured listings fetched successfully");
  } catch (error) {
    console.error("Get featured listings error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function getListing(req: Request, res: Response): Promise<void> {
  try {
    const id = getParam(req.params.id);
    const result = idParamSchema.safeParse({ id });
    if (!result.success) {
      errorResponse(res, "Invalid listing ID format", 400, result.error.flatten());
      return;
    }

    const oid = toObjectId(id);
    if (!oid) {
      errorResponse(res, "Invalid listing ID format", 400);
      return;
    }

    const listingsCollection = getCollection<IListing>("listings");
    const listing = await listingsCollection.findOne({ _id: oid });

    if (!listing) {
      notFoundResponse(res, "Listing not found");
      return;
    }

    const isOwner = req.user?.id === listing.sellerId.toString();
    const isAdmin = req.user?.role === "admin";
    if (
      listing.status !== "approved" &&
      listing.status !== "active" &&
      listing.status !== "sold" &&
      !isOwner &&
      !isAdmin
    ) {
      notFoundResponse(res, "Listing not found");
      return;
    }

    const populated = await populateListings([listing], {
      sellerProjection: {
        name: 1,
        avatar: 1,
        profileImage: 1,
        businessName: 1,
        businessDescription: 1,
        phone: 1,
        address: 1,
        createdAt: 1,
        isSellerApproved: 1,
        sellerStatus: 1,
        sellerApplicationStatus: 1,
      },
    });

    const sellerId = listing.sellerId;
    const [reviewAgg, completedOrders, activeListings, inquiryDocs] = await Promise.all([
      getCollection<IReview>("reviews")
        .aggregate<{ avgRating: number; count: number }>([
          { $match: { sellerId } },
          {
            $group: {
              _id: null,
              avgRating: { $avg: "$rating" },
              count: { $sum: 1 },
            },
          },
        ])
        .toArray(),
      getCollection<IOrder>("orders").countDocuments({
        sellerId,
        status: "delivered",
      }),
      listingsCollection.countDocuments({
        sellerId,
        status: { $in: ["approved", "active"] },
      }),
      getCollection<IInquiry>("inquiries")
        .find(
          { sellerId },
          { projection: { status: 1, createdAt: 1, repliedAt: 1 } }
        )
        .toArray(),
    ]);

    const answeredInquiries = inquiryDocs.filter(
      (item) => item.status === "answered" && item.repliedAt instanceof Date
    );
    const responseRate =
      inquiryDocs.length > 0
        ? Math.round((answeredInquiries.length / inquiryDocs.length) * 100)
        : null;
    const avgResponseHours =
      answeredInquiries.length > 0
        ? Math.round(
            (answeredInquiries.reduce(
              (sum, item) =>
                sum +
                Math.max(
                  0,
                  (item.repliedAt!.getTime() - item.createdAt.getTime()) / (1000 * 60 * 60)
                ),
              0
            ) /
              answeredInquiries.length) *
              10
          ) / 10
        : null;

    const sellerDoc =
      typeof populated[0].sellerId === "object" && "name" in populated[0].sellerId
        ? populated[0].sellerId
        : null;
    const isVerified = Boolean(
      sellerDoc?.isSellerApproved ||
        sellerDoc?.sellerStatus === "approved" ||
        sellerDoc?.sellerApplicationStatus === "approved"
    );

    const sellerStats = {
      isVerified,
      averageRating:
        reviewAgg[0] && reviewAgg[0].count > 0
          ? Math.round(reviewAgg[0].avgRating * 10) / 10
          : null,
      reviewCount: reviewAgg[0]?.count ?? 0,
      completedOrders,
      activeListings,
      responseRate,
      responseTimeHours: avgResponseHours,
    };

    // Increment views asynchronously for public views
    if (!isOwner && !isAdmin) {
      await listingsCollection.updateOne({ _id: oid }, { $inc: { views: 1 } });
    }

    successResponse(
      res,
      { ...populated[0], sellerStats },
      "Listing fetched successfully"
    );
  } catch (error) {
    console.error("Get listing error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function getListingInsights(req: Request, res: Response): Promise<void> {
  try {
    const id = getParam(req.params.id);
    const result = idParamSchema.safeParse({ id });
    if (!result.success) {
      errorResponse(res, "Invalid listing ID format", 400, result.error.flatten());
      return;
    }

    const oid = toObjectId(id);
    if (!oid) {
      errorResponse(res, "Invalid listing ID format", 400);
      return;
    }

    const listingsCollection = getCollection<IListing>("listings");
    const listing = await listingsCollection.findOne({ _id: oid });
    if (!listing) {
      notFoundResponse(res, "Listing not found");
      return;
    }

    const activeFilter = {
      _id: { $ne: oid },
      status: { $in: ["approved", "active"] as ListingStatus[] },
    };

    const [similarDocs, moreFromSellerDocs, relatedCategoryDocs, comparableDocs] =
      await Promise.all([
        listingsCollection
          .find({ ...activeFilter, categoryId: listing.categoryId })
          .sort({ isFeatured: -1, views: -1, createdAt: -1 })
          .limit(6)
          .toArray(),
        listingsCollection
          .find({ ...activeFilter, sellerId: listing.sellerId })
          .sort({ createdAt: -1 })
          .limit(4)
          .toArray(),
        getCollection<ICategory>("categories")
          .find({ _id: { $ne: listing.categoryId }, isActive: true })
          .sort({ sortOrder: 1, name: 1 })
          .limit(8)
          .toArray(),
        listingsCollection
          .find(
            { ...activeFilter, categoryId: listing.categoryId },
            { projection: { title: 1, price: 1, condition: 1, images: 1, location: 1 } }
          )
          .sort({ price: 1 })
          .limit(20)
          .toArray(),
      ]);

    const [similarProducts, moreFromSeller] = await Promise.all([
      populateListings(similarDocs),
      populateListings(moreFromSellerDocs),
    ]);

    const prices = comparableDocs.map((item) => item.price).filter((p) => Number.isFinite(p) && p > 0);
    const sufficientData = prices.length >= 2;
    const priceComparison = sufficientData
      ? {
          sufficientData: true,
          count: prices.length,
          minPrice: Math.min(...prices),
          maxPrice: Math.max(...prices),
          averagePrice: Math.round(prices.reduce((a, b) => a + b, 0) / prices.length),
          comparables: comparableDocs.slice(0, 4).map((item) => ({
            id: item._id.toString(),
            title: item.title,
            price: item.price,
            condition: item.condition,
            location: item.location,
            image: item.images[0] ?? "",
          })),
        }
      : {
          sufficientData: false,
          count: prices.length,
          minPrice: null,
          maxPrice: null,
          averagePrice: null,
          comparables: [],
        };

    successResponse(
      res,
      {
        similarProducts,
        moreFromSeller,
        relatedCategories: relatedCategoryDocs,
        priceComparison,
      },
      "Listing insights fetched successfully"
    );
  } catch (error) {
    console.error("Get listing insights error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function createListing(req: Request, res: Response): Promise<void> {
  try {
    const result = listingCreateSchema.safeParse(req.body);
    if (!result.success) {
      errorResponse(res, "Validation failed", 400, result.error.flatten().fieldErrors);
      return;
    }

    const sellerId = toObjectId(req.user?.id);
    if (!sellerId) {
      errorResponse(res, "Unauthorized", 401);
      return;
    }

    const {
      title,
      description,
      images,
      videoUrl,
      price,
      originalPrice,
      isNegotiable,
      warranty,
      categoryId,
      condition,
      conditionGrade,
      specifications,
      delivery,
      location,
    } = result.data;
    const categoryOid = toObjectId(categoryId);
    if (!categoryOid) {
      errorResponse(res, "Invalid category ID", 400);
      return;
    }

    const categoriesCollection = getCollection<ICategory>("categories");
    const categoryExists = await categoriesCollection.findOne({ _id: categoryOid });
    if (!categoryExists) {
      errorResponse(res, "Invalid category ID", 400);
      return;
    }

    const now = new Date();
    const newListing: IListing = {
      title,
      description,
      images,
      ...(videoUrl ? { videoUrl } : {}),
      price,
      ...(originalPrice !== undefined ? { originalPrice } : {}),
      ...(isNegotiable !== undefined ? { isNegotiable } : {}),
      ...(warranty ? { warranty } : {}),
      categoryId: categoryOid,
      condition,
      ...(conditionGrade ? { conditionGrade } : {}),
      ...(specifications && Object.keys(specifications).length > 0 ? { specifications } : {}),
      ...(delivery ? { delivery } : {}),
      location,
      sellerId,
      status: "pending",
      isFeatured: false,
      views: 0,
      isSample: false,
      createdAt: now,
      updatedAt: now,
    };

    const listingsCollection = getCollection<IListing>("listings");
    const insertResult = await listingsCollection.insertOne(newListing);
    const created = await listingsCollection.findOne({ _id: insertResult.insertedId });
    if (!created) {
      errorResponse(res, "Internal server error", 500);
      return;
    }

    const populated = await populateListings([created]);
    successResponse(res, populated[0], "Listing created and pending admin approval", 201);
  } catch (error) {
    console.error("Create listing error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function updateListing(req: Request, res: Response): Promise<void> {
  try {
    const id = getParam(req.params.id);
    const result = idParamSchema.safeParse({ id });
    if (!result.success) {
      errorResponse(res, "Invalid listing ID format", 400, result.error.flatten());
      return;
    }

    const oid = toObjectId(id);
    if (!oid) {
      errorResponse(res, "Invalid listing ID format", 400);
      return;
    }

    const bodyResult = listingUpdateSchema.safeParse(req.body);
    if (!bodyResult.success) {
      errorResponse(res, "Validation failed", 400, bodyResult.error.flatten().fieldErrors);
      return;
    }

    const listingsCollection = getCollection<IListing>("listings");
    const listing = await listingsCollection.findOne({ _id: oid });
    if (!listing) {
      notFoundResponse(res, "Listing not found");
      return;
    }

    const isOwner = listing.sellerId.toString() === req.user?.id;
    const isAdmin = req.user?.role === "admin";
    if (!isOwner && !isAdmin) {
      errorResponse(res, "Not authorized to update this listing", 403);
      return;
    }

    const ordersCollection = getCollection<IOrder>("orders");
    const activeOrder = await ordersCollection.findOne({
      listingId: oid,
      status: { $in: ["confirmed", "paid", "shipped"] },
    });
    if (activeOrder && !isAdmin) {
      errorResponse(res, "Cannot modify a listing with an active confirmed order", 409);
      return;
    }

    const { categoryId, videoUrl, ...rest } = bodyResult.data;
    const setFields: Partial<IListing> = {
      ...rest,
      ...(videoUrl !== undefined && videoUrl !== "" ? { videoUrl } : {}),
      // Re-submit for admin review when edited by seller
      ...(isAdmin ? {} : { status: "pending" }),
      updatedAt: new Date(),
    };

    if (categoryId !== undefined) {
      const categoryOid = toObjectId(categoryId);
      if (!categoryOid) {
        errorResponse(res, "Invalid category ID", 400);
        return;
      }
      setFields.categoryId = categoryOid;
    }

    const updated = await listingsCollection.findOneAndUpdate(
      { _id: oid },
      { $set: setFields },
      { returnDocument: "after" }
    );

    successResponse(res, updated, "Listing updated successfully");
  } catch (error) {
    console.error("Update listing error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function deleteListing(req: Request, res: Response): Promise<void> {
  try {
    const id = getParam(req.params.id);
    const result = idParamSchema.safeParse({ id });
    if (!result.success) {
      errorResponse(res, "Invalid listing ID format", 400, result.error.flatten());
      return;
    }

    const oid = toObjectId(id);
    if (!oid) {
      errorResponse(res, "Invalid listing ID format", 400);
      return;
    }

    const listingsCollection = getCollection<IListing>("listings");
    const listing = await listingsCollection.findOne({ _id: oid });
    if (!listing) {
      notFoundResponse(res, "Listing not found");
      return;
    }

    const isOwner = listing.sellerId.toString() === req.user?.id;
    const isAdmin = req.user?.role === "admin";
    if (!isOwner && !isAdmin) {
      errorResponse(res, "Not authorized to delete this listing", 403);
      return;
    }

    // Preserve historical order records: soft-mark as rejected/unavailable if orders exist
    const ordersCollection = getCollection<IOrder>("orders");
    const orderCount = await ordersCollection.countDocuments({ listingId: oid });
    if (orderCount > 0) {
      await listingsCollection.updateOne(
        { _id: oid },
        { $set: { status: "rejected", isFeatured: false, updatedAt: new Date() } }
      );
      successResponse(
        res,
        { id, archived: true },
        "Listing has existing orders and was archived instead of permanently deleted"
      );
      return;
    }

    await listingsCollection.deleteOne({ _id: oid });
    successResponse(res, { id, archived: false }, "Listing deleted successfully");
  } catch (error) {
    console.error("Delete listing error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function getMyListings(req: Request, res: Response): Promise<void> {
  try {
    const page = Math.max(1, Number(getQueryString(req.query.page) ?? 1));
    const limit = Math.min(100, Math.max(1, Number(getQueryString(req.query.limit) ?? 20)));
    const sortSpec = resolveSort(
      getQueryString(req.query.sort),
      getQueryString(req.query.order)
    );
    const skip = (page - 1) * limit;

    const sellerId = toObjectId(req.user?.id);
    if (!sellerId) {
      errorResponse(res, "Unauthorized", 401);
      return;
    }

    const query: Filter<IListing> = { sellerId };
    const status = getQueryString(req.query.status);
    if (status && isListingStatus(status)) {
      query.status = status;
    }

    const listingsCollection = getCollection<IListing>("listings");
    const [docs, total] = await Promise.all([
      listingsCollection.find(query).sort(sortSpec).skip(skip).limit(limit).toArray(),
      listingsCollection.countDocuments(query),
    ]);

    const populated = await populateListings(docs, { populateSeller: false });

    successResponse(
      res,
      {
        items: populated,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
      "Seller listings fetched successfully"
    );
  } catch (error) {
    console.error("Get my listings error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function approveListing(req: Request, res: Response): Promise<void> {
  try {
    const id = getParam(req.params.id);
    const oid = toObjectId(id);
    if (!oid) {
      errorResponse(res, "Invalid listing ID format", 400);
      return;
    }

    const listingsCollection = getCollection<IListing>("listings");
    const updated = await listingsCollection.findOneAndUpdate(
      { _id: oid },
      {
        $set: { status: "approved", updatedAt: new Date() },
        $unset: { rejectionReason: "" },
      },
      { returnDocument: "after" }
    );

    if (!updated) {
      notFoundResponse(res, "Listing not found");
      return;
    }

    successResponse(res, updated, "Listing approved successfully");
  } catch (error) {
    console.error("Approve listing error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function rejectListing(req: Request, res: Response): Promise<void> {
  try {
    const id = getParam(req.params.id);
    const oid = toObjectId(id);
    if (!oid) {
      errorResponse(res, "Invalid listing ID format", 400);
      return;
    }

    const bodyResult = rejectListingSchema.safeParse(req.body ?? {});
    const reason = bodyResult.success ? bodyResult.data.reason : undefined;

    const listingsCollection = getCollection<IListing>("listings");
    const updated = await listingsCollection.findOneAndUpdate(
      { _id: oid },
      {
        $set: {
          status: "rejected",
          isFeatured: false,
          ...(reason ? { rejectionReason: reason } : {}),
          updatedAt: new Date(),
        },
      },
      { returnDocument: "after" }
    );

    if (!updated) {
      notFoundResponse(res, "Listing not found");
      return;
    }

    successResponse(res, updated, "Listing rejected");
  } catch (error) {
    console.error("Reject listing error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function toggleFeatureListing(req: Request, res: Response): Promise<void> {
  try {
    const id = getParam(req.params.id);
    const oid = toObjectId(id);
    if (!oid) {
      errorResponse(res, "Invalid listing ID format", 400);
      return;
    }

    const bodyResult = featureListingSchema.safeParse(req.body);
    if (!bodyResult.success) {
      errorResponse(res, "Validation failed", 400, bodyResult.error.flatten().fieldErrors);
      return;
    }

    const listingsCollection = getCollection<IListing>("listings");
    const updated = await listingsCollection.findOneAndUpdate(
      { _id: oid },
      { $set: { isFeatured: bodyResult.data.isFeatured, updatedAt: new Date() } },
      { returnDocument: "after" }
    );

    if (!updated) {
      notFoundResponse(res, "Listing not found");
      return;
    }

    successResponse(
      res,
      updated,
      bodyResult.data.isFeatured ? "Listing featured" : "Listing unfeatured"
    );
  } catch (error) {
    console.error("Feature listing error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}
