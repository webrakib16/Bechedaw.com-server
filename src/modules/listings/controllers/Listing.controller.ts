import { Request, Response } from "express";
import { ObjectId, type Filter, type Sort, type WithId } from "mongodb";
import { z } from "zod";
import { listingCreateSchema, listingUpdateSchema, idParamSchema } from "../validation/listing.validation.js";
import type { IListing } from "../Models/Listing.js";
import type { ICategory } from "../../categories/Models/Category.js";
import type { IUser } from "../../users/Models/User.js";
import type { IOrder } from "../../orders/Models/Order.js";
import type { IReview } from "../../reviews/Models/Review.js";
import type { IInquiry } from "../../inquiries/Models/Inquiry.js";
import type { IFavorite } from "../../favorites/Models/Favorite.js";
import { getCollection, toObjectId } from "../../../config/Database.js";
import { getParam, getQueryString } from "../../../utils/params.js";
import { errorResponse, notFoundResponse, successResponse } from "../../../utils/apiResponse.js";
import {
  createNotification,
  createNotificationsForRecipients,
} from "../../notifications/services/Notification.service.js";

const MAX_FEATURED_PER_SELLER = 3;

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

const promoteListingSchema = z.object({
  isFeatured: z.boolean().optional().default(true),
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

type VerifiedReviewView = {
  id: string;
  listingId: string;
  listingTitle?: string;
  rating: number;
  comment: string;
  createdAt: Date;
  verifiedPurchase: true;
  reviewerName: string;
  reviewerAvatar?: string;
};

/**
 * Loads reviews that are backed by a delivered, paid order belonging to the
 * same buyer. Reviews without a verified order are excluded from both the
 * summary and the displayed list.
 */
async function loadVerifiedReviews(
  reviewFilter: Filter<IReview>,
  options: { limit?: number; includeListingTitle?: boolean } = {}
): Promise<{
  items: VerifiedReviewView[];
  count: number;
  averageRating: number | null;
}> {
  const docs = await getCollection<IReview>("reviews")
    .find(reviewFilter)
    .sort({ createdAt: -1 })
    .limit(options.limit ?? 200)
    .toArray();

  if (docs.length === 0) {
    return { items: [], count: 0, averageRating: null };
  }

  const orderIds = [
    ...new Set(docs.map((review) => review.orderId.toString())),
  ]
    .map((id) => toObjectId(id))
    .filter((id): id is ObjectId => Boolean(id));
  const orders =
    orderIds.length > 0
      ? await getCollection<IOrder>("orders")
          .find({ _id: { $in: orderIds } })
          .toArray()
      : [];
  const orderMap = new Map(orders.map((order) => [order._id.toString(), order]));

  const verified = docs.filter((review) => {
    const order = orderMap.get(review.orderId.toString());
    if (!order) return false;
    const reviewerId = (review.buyerId ?? review.reviewerId)?.toString();
    return (
      order.status === "delivered" &&
      (order.paymentStatus === "paid" || order.paymentStatus === "completed") &&
      order.buyerId.toString() === reviewerId
    );
  });

  if (verified.length === 0) {
    return { items: [], count: 0, averageRating: null };
  }

  const reviewerIds = [
    ...new Set(
      verified.map((review) => (review.reviewerId ?? review.buyerId).toString())
    ),
  ]
    .map((id) => toObjectId(id))
    .filter((id): id is ObjectId => Boolean(id));
  const reviewerDocs =
    reviewerIds.length > 0
      ? await getCollection<IUser>("users")
          .find(
            { _id: { $in: reviewerIds } },
            { projection: { name: 1, avatar: 1, profileImage: 1 } }
          )
          .toArray()
      : [];
  const reviewerMap = new Map(
    reviewerDocs.map((user) => [user._id.toString(), user])
  );

  let listingTitleMap = new Map<string, string>();
  if (options.includeListingTitle) {
    const listingIds = [
      ...new Set(verified.map((review) => review.listingId.toString())),
    ]
      .map((id) => toObjectId(id))
      .filter((id): id is ObjectId => Boolean(id));
    const listingDocs =
      listingIds.length > 0
        ? await getCollection<IListing>("listings")
            .find({ _id: { $in: listingIds } }, { projection: { title: 1 } })
            .toArray()
        : [];
    listingTitleMap = new Map(
      listingDocs.map((doc) => [doc._id.toString(), doc.title])
    );
  }

  const totalRating = verified.reduce((sum, review) => sum + review.rating, 0);
  const items = verified.map((review) => {
    const reviewer = reviewerMap.get(
      (review.reviewerId ?? review.buyerId).toString()
    );
    const avatar = reviewer?.avatar ?? reviewer?.profileImage;
    return {
      id: review._id.toString(),
      listingId: review.listingId.toString(),
      ...(options.includeListingTitle
        ? {
            listingTitle:
              listingTitleMap.get(review.listingId.toString()) ?? "Listing",
          }
        : {}),
      rating: review.rating,
      comment: (review.comment ?? review.content ?? "").trim(),
      createdAt: review.createdAt,
      verifiedPurchase: true as const,
      reviewerName: reviewer?.name?.trim() || "Verified Buyer",
      ...(avatar ? { reviewerAvatar: avatar } : {}),
    };
  });

  return {
    items,
    count: verified.length,
    averageRating: Math.round((totalRating / verified.length) * 10) / 10,
  };
}

type ReviewEligibilityView = {
  eligible: boolean;
  orderId?: string;
  reason:
    | "eligible"
    | "no-order"
    | "not-delivered"
    | "not-paid"
    | "already-reviewed"
    | "own-listing"
    | null;
  alreadyReviewed: boolean;
};

async function getReviewEligibility(
  listing: WithId<IListing>,
  viewerId?: string
): Promise<ReviewEligibilityView> {
  const userOid = toObjectId(viewerId);
  if (!userOid) {
    return { eligible: false, reason: "no-order", alreadyReviewed: false };
  }
  if (listing.sellerId.toString() === userOid.toString()) {
    return { eligible: false, reason: "own-listing", alreadyReviewed: false };
  }

  const orders = await getCollection<IOrder>("orders")
    .find({ listingId: listing._id, buyerId: userOid })
    .sort({ createdAt: -1 })
    .toArray();
  if (orders.length === 0) {
    return { eligible: false, reason: "no-order", alreadyReviewed: false };
  }

  const paidOrders = orders.filter(
    (order) =>
      order.paymentStatus === "paid" || order.paymentStatus === "completed"
  );
  if (paidOrders.length === 0) {
    return { eligible: false, reason: "not-paid", alreadyReviewed: false };
  }

  const deliveredPaidOrders = paidOrders.filter(
    (order) => order.status === "delivered"
  );
  if (deliveredPaidOrders.length === 0) {
    return { eligible: false, reason: "not-delivered", alreadyReviewed: false };
  }

  const existingReviews = await getCollection<IReview>("reviews")
    .find(
      { orderId: { $in: deliveredPaidOrders.map((order) => order._id) } },
      { projection: { orderId: 1 } }
    )
    .toArray();
  const reviewedOrderIds = new Set(
    existingReviews.map((review) => review.orderId.toString())
  );
  const eligibleOrder = deliveredPaidOrders.find(
    (order) => !reviewedOrderIds.has(order._id.toString())
  );

  if (!eligibleOrder) {
    return {
      eligible: false,
      reason: "already-reviewed",
      alreadyReviewed: true,
    };
  }

  return {
    eligible: true,
    orderId: eligibleOrder._id.toString(),
    reason: "eligible",
    alreadyReviewed: false,
  };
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
        paymentStatus: { $in: ["paid", "completed"] },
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

    const [
      similarDocs,
      moreFromSellerDocs,
      relatedCategoryDocs,
      comparableDocs,
      listingReviews,
      sellerReviews,
      reviewEligibility,
    ] = await Promise.all([
      listingsCollection
        .find({ ...activeFilter, categoryId: listing.categoryId })
        .sort({ isFeatured: -1, views: -1, createdAt: -1 })
        .limit(4)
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
          {
            ...activeFilter,
            categoryId: listing.categoryId,
            price: { $gt: 0 },
          },
          { projection: { title: 1, price: 1, condition: 1, images: 1, location: 1 } }
        )
        .sort({ price: 1 })
        .limit(20)
        .toArray(),
      // Product reviews are scoped to this listing only.
      loadVerifiedReviews({ listingId: oid }, { limit: 100 }),
      // Seller reputation is aggregated across all of the seller's sales.
      loadVerifiedReviews(
        { sellerId: listing.sellerId },
        { limit: 200, includeListingTitle: true }
      ),
      getReviewEligibility(listing, req.user?.id),
    ]);

    const [similarProducts, moreFromSeller] = await Promise.all([
      populateListings(similarDocs),
      populateListings(moreFromSellerDocs),
    ]);

    const validComparables = comparableDocs.filter(
      (item) =>
        item._id.toString() !== oid.toString() &&
        typeof item.price === "number" &&
        Number.isFinite(item.price) &&
        item.price > 0
    );
    const prices = validComparables.map((item) => item.price);
    const sufficientData = prices.length >= 2;
    const priceComparison = sufficientData
      ? {
          sufficientData: true,
          count: prices.length,
          minPrice: Math.min(...prices),
          maxPrice: Math.max(...prices),
          averagePrice: Math.round(
            prices.reduce((sum, price) => sum + price, 0) / prices.length
          ),
          comparables: validComparables.slice(0, 4).map((item) => ({
            id: item._id.toString(),
            title: item.title,
            price: item.price,
            condition: item.condition,
            location: item.location,
            image: item.images?.[0] ?? "",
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
        reviews: listingReviews.items.slice(0, 6),
        reviewSummary: {
          averageRating: listingReviews.averageRating,
          reviewCount: listingReviews.count,
        },
        reviewEligibility,
        sellerFeedback: {
          averageRating: sellerReviews.averageRating,
          reviewCount: sellerReviews.count,
          reviews: sellerReviews.items.slice(0, 4),
        },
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

    if (!updated) {
      notFoundResponse(res, "Listing not found");
      return;
    }

    // Optional feature: notify users who wishlisted this listing when its price drops.
    if (
      !isAdmin &&
      typeof rest.price === "number" &&
      rest.price < listing.price
    ) {
      const favorites = await getCollection<IFavorite>("favorites")
        .find(
          { listingId: oid },
          { projection: { userId: 1 } }
        )
        .toArray();
      const recipientIds = favorites
        .map((favorite) => favorite.userId)
        .filter(
          (userId) => userId.toString() !== listing.sellerId.toString()
        );

      if (recipientIds.length > 0) {
        await createNotificationsForRecipients(recipientIds, {
          type: "price-drop",
          title: "Price dropped on a wishlisted item",
          message: `"${updated.title}" is now BDT ${rest.price.toLocaleString("en-US")} (was BDT ${listing.price.toLocaleString("en-US")}).`,
          link: `/listings/${id}`,
          metadata: {
            listingId: id,
            oldPrice: listing.price,
            newPrice: rest.price,
          },
        });
      }
    }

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

    await createNotification({
      recipientId: updated.sellerId,
      type: "listing-approved",
      title: "Listing approved",
      message: `Your listing "${updated.title}" was approved and is now live on the marketplace.`,
      link: `/listings/${id}`,
      metadata: { listingId: id },
    });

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

    await createNotification({
      recipientId: updated.sellerId,
      type: "listing-rejected",
      title: "Listing rejected",
      message: reason
        ? `Your listing "${updated.title}" was rejected. Reason: ${reason}`
        : `Your listing "${updated.title}" was rejected. Update it and resubmit for review.`,
      link: "/dashboard/seller/listings",
      metadata: { listingId: id, ...(reason ? { reason } : {}) },
    });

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

/**
 * Optional feature: approved sellers can promote (feature) up to three of their
 * own approved/active listings for higher homepage and browse visibility.
 */
export async function promoteListing(req: Request, res: Response): Promise<void> {
  try {
    const id = getParam(req.params.id);
    const oid = toObjectId(id);
    if (!oid) {
      errorResponse(res, "Invalid listing ID format", 400);
      return;
    }

    const bodyResult = promoteListingSchema.safeParse(req.body ?? {});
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
      errorResponse(res, "Not authorized to promote this listing", 403);
      return;
    }

    const shouldFeature = bodyResult.data.isFeatured !== false;

    if (shouldFeature) {
      if (listing.status !== "approved" && listing.status !== "active") {
        errorResponse(
          res,
          "Only approved or active listings can be promoted",
          400
        );
        return;
      }

      if (!listing.isFeatured) {
        const featuredCount = await listingsCollection.countDocuments({
          sellerId: listing.sellerId,
          isFeatured: true,
          status: { $in: ["approved", "active"] },
          _id: { $ne: oid },
        });
        if (featuredCount >= MAX_FEATURED_PER_SELLER) {
          errorResponse(
            res,
            `You can promote up to ${MAX_FEATURED_PER_SELLER} active listings at a time. Remove a promotion before featuring another.`,
            400
          );
          return;
        }
      }
    }

    const updated = await listingsCollection.findOneAndUpdate(
      { _id: oid },
      { $set: { isFeatured: shouldFeature, updatedAt: new Date() } },
      { returnDocument: "after" }
    );
    if (!updated) {
      notFoundResponse(res, "Listing not found");
      return;
    }

    successResponse(
      res,
      updated,
      shouldFeature
        ? "Listing promoted — it will now stand out in featured sections."
        : "Listing promotion removed"
    );
  } catch (error) {
    console.error("Promote listing error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}
