import { getCollection, toObjectId } from "../../../config/Database";
import { errorResponse, successResponse } from "../../../utils/apiResponse";
/**
 * Helper: date threshold for last 12 months.
 */
function twelveMonthsAgo() {
    const d = new Date();
    d.setMonth(d.getMonth() - 11);
    d.setDate(1);
    d.setHours(0, 0, 0, 0);
    return d;
}
/**
 * Challenge 4: Admin Platform-Wide Analytics using MongoDB Aggregation Pipelines.
 */
export async function getAdminAnalytics(_req, res) {
    try {
        const usersCol = getCollection("users");
        const listingsCol = getCollection("listings");
        const ordersCol = getCollection("orders");
        const applicationsCol = getCollection("sellerApplications");
        const since = twelveMonthsAgo();
        const [userCountsAgg, listingStatusAgg, orderTotalsAgg, monthlyOrderRevenueAgg, monthlyListingTrendAgg, popularCategoriesAgg, sellerAppStatusAgg, sellerAppMonthlyAgg, topSellersAgg,] = await Promise.all([
            // 1. User & Seller role breakdown
            usersCol
                .aggregate([
                {
                    $group: {
                        _id: {
                            role: "$role",
                            sellerStatus: {
                                $ifNull: ["$sellerStatus", "$sellerApplicationStatus"],
                            },
                        },
                        count: { $sum: 1 },
                    },
                },
                { $sort: { "_id.role": 1 } },
            ])
                .toArray(),
            // 2. Listing status distribution
            listingsCol
                .aggregate([
                { $group: { _id: "$status", count: { $sum: 1 } } },
                { $project: { _id: 0, status: "$_id", count: 1 } },
                { $sort: { count: -1 } },
            ])
                .toArray(),
            // 3. Total orders & paid revenue
            ordersCol
                .aggregate([
                {
                    $group: {
                        _id: null,
                        totalOrders: { $sum: 1 },
                        paidOrders: {
                            $sum: {
                                $cond: [
                                    { $in: ["$paymentStatus", ["paid", "completed"]] },
                                    1,
                                    0,
                                ],
                            },
                        },
                        totalRevenue: {
                            $sum: {
                                $cond: [
                                    { $in: ["$paymentStatus", ["paid", "completed"]] },
                                    "$amount",
                                    0,
                                ],
                            },
                        },
                    },
                },
                { $project: { _id: 0, totalOrders: 1, paidOrders: 1, totalRevenue: 1 } },
            ])
                .toArray(),
            // 4. Monthly order & revenue trends (last 12 months)
            ordersCol
                .aggregate([
                { $match: { createdAt: { $gte: since } } },
                {
                    $group: {
                        _id: {
                            year: { $year: "$createdAt" },
                            month: { $month: "$createdAt" },
                        },
                        orders: { $sum: 1 },
                        revenue: {
                            $sum: {
                                $cond: [
                                    { $in: ["$paymentStatus", ["paid", "completed"]] },
                                    "$amount",
                                    0,
                                ],
                            },
                        },
                    },
                },
                {
                    $project: {
                        _id: 0,
                        year: "$_id.year",
                        month: "$_id.month",
                        orders: 1,
                        revenue: 1,
                    },
                },
                { $sort: { year: 1, month: 1 } },
            ])
                .toArray(),
            // 5. Monthly listing trends (last 12 months)
            listingsCol
                .aggregate([
                { $match: { createdAt: { $gte: since } } },
                {
                    $group: {
                        _id: {
                            year: { $year: "$createdAt" },
                            month: { $month: "$createdAt" },
                        },
                        listings: { $sum: 1 },
                    },
                },
                {
                    $project: {
                        _id: 0,
                        year: "$_id.year",
                        month: "$_id.month",
                        listings: 1,
                    },
                },
                { $sort: { year: 1, month: 1 } },
            ])
                .toArray(),
            // 6. Most popular categories by listing count
            listingsCol
                .aggregate([
                { $group: { _id: "$categoryId", count: { $sum: 1 } } },
                { $sort: { count: -1 } },
                { $limit: 10 },
                {
                    $lookup: {
                        from: "categories",
                        localField: "_id",
                        foreignField: "_id",
                        as: "category",
                    },
                },
                { $unwind: { path: "$category", preserveNullAndEmptyArrays: true } },
                {
                    $project: {
                        _id: 0,
                        categoryId: "$_id",
                        name: { $ifNull: ["$category.name", "Uncategorized"] },
                        slug: "$category.slug",
                        listingCount: "$count",
                    },
                },
            ])
                .toArray(),
            // 7. Seller application counts by status
            applicationsCol
                .aggregate([
                { $group: { _id: "$status", count: { $sum: 1 } } },
                { $project: { _id: 0, status: "$_id", count: 1 } },
            ])
                .toArray(),
            // 8. Seller application approval trends (last 12 months)
            applicationsCol
                .aggregate([
                { $match: { createdAt: { $gte: since } } },
                {
                    $group: {
                        _id: {
                            year: { $year: "$createdAt" },
                            month: { $month: "$createdAt" },
                            status: "$status",
                        },
                        count: { $sum: 1 },
                    },
                },
                {
                    $project: {
                        _id: 0,
                        year: "$_id.year",
                        month: "$_id.month",
                        status: "$_id.status",
                        count: 1,
                    },
                },
                { $sort: { year: 1, month: 1 } },
            ])
                .toArray(),
            // 9. Top sellers by paid revenue & orders
            ordersCol
                .aggregate([
                { $match: { paymentStatus: { $in: ["paid", "completed"] } } },
                {
                    $group: {
                        _id: "$sellerId",
                        totalOrders: { $sum: 1 },
                        totalRevenue: { $sum: "$amount" },
                    },
                },
                { $sort: { totalRevenue: -1 } },
                { $limit: 10 },
                {
                    $lookup: {
                        from: "users",
                        localField: "_id",
                        foreignField: "_id",
                        as: "seller",
                        pipeline: [
                            { $project: { name: 1, email: 1, businessName: 1, avatar: 1, profileImage: 1 } },
                        ],
                    },
                },
                { $unwind: { path: "$seller", preserveNullAndEmptyArrays: true } },
                {
                    $project: {
                        _id: 0,
                        sellerId: "$_id",
                        name: { $ifNull: ["$seller.businessName", "$seller.name"] },
                        email: "$seller.email",
                        totalOrders: 1,
                        totalRevenue: 1,
                    },
                },
            ])
                .toArray(),
        ]);
        let totalUsers = 0;
        let totalSellers = 0;
        let pendingSellers = 0;
        let approvedSellers = 0;
        let rejectedSellers = 0;
        for (const row of userCountsAgg) {
            const role = row._id?.role;
            const sellerStatus = row._id?.sellerStatus;
            const count = Number(row.count ?? 0);
            totalUsers += count;
            if (role === "seller") {
                totalSellers += count;
                if (sellerStatus === "pending")
                    pendingSellers += count;
                else if (sellerStatus === "approved")
                    approvedSellers += count;
                else if (sellerStatus === "rejected")
                    rejectedSellers += count;
            }
        }
        const listingStatusCounts = {
            active: 0,
            approved: 0,
            pending: 0,
            sold: 0,
            rejected: 0,
        };
        let totalListings = 0;
        for (const row of listingStatusAgg) {
            const key = String(row.status);
            const count = Number(row.count ?? 0);
            listingStatusCounts[key] = count;
            totalListings += count;
        }
        const orderSummary = orderTotalsAgg[0] ?? {
            totalOrders: 0,
            paidOrders: 0,
            totalRevenue: 0,
        };
        successResponse(res, {
            overview: {
                totalUsers,
                totalSellers,
                pendingSellers,
                approvedSellers,
                rejectedSellers,
                totalListings,
                listingStatusCounts,
                totalOrders: orderSummary.totalOrders,
                paidOrders: orderSummary.paidOrders,
                totalRevenue: orderSummary.totalRevenue,
            },
            listingStatusDistribution: listingStatusAgg,
            monthlyOrderRevenueTrends: monthlyOrderRevenueAgg,
            monthlyListingTrends: monthlyListingTrendAgg,
            popularCategories: popularCategoriesAgg,
            sellerApplications: {
                byStatus: sellerAppStatusAgg,
                monthlyTrends: sellerAppMonthlyAgg,
            },
            topSellers: topSellersAgg,
        }, "Admin analytics fetched successfully");
    }
    catch (error) {
        console.error("Admin analytics error:", error);
        errorResponse(res, "Internal server error", 500);
    }
}
/**
 * Challenge 4: Seller Dashboard Analytics using MongoDB Aggregation Pipelines.
 */
export async function getSellerAnalytics(req, res) {
    try {
        const sellerOid = toObjectId(req.user?.id);
        if (!sellerOid) {
            errorResponse(res, "Unauthorized", 401);
            return;
        }
        const listingsCol = getCollection("listings");
        const ordersCol = getCollection("orders");
        const since = twelveMonthsAgo();
        const [listingStatusAgg, orderStatsAgg, monthlySalesAgg, recentOrders] = await Promise.all([
            listingsCol
                .aggregate([
                { $match: { sellerId: sellerOid } },
                { $group: { _id: "$status", count: { $sum: 1 } } },
                { $project: { _id: 0, status: "$_id", count: 1 } },
            ])
                .toArray(),
            ordersCol
                .aggregate([
                { $match: { sellerId: sellerOid } },
                {
                    $group: {
                        _id: null,
                        totalOrders: { $sum: 1 },
                        totalSalesRevenue: {
                            $sum: {
                                $cond: [
                                    { $in: ["$paymentStatus", ["paid", "completed"]] },
                                    "$amount",
                                    0,
                                ],
                            },
                        },
                        pendingShipments: {
                            $sum: {
                                $cond: [
                                    {
                                        $and: [
                                            { $in: ["$paymentStatus", ["paid", "completed"]] },
                                            { $in: ["$status", ["confirmed", "paid", "pending"]] },
                                        ],
                                    },
                                    1,
                                    0,
                                ],
                            },
                        },
                    },
                },
                {
                    $project: {
                        _id: 0,
                        totalOrders: 1,
                        totalSalesRevenue: 1,
                        pendingShipments: 1,
                    },
                },
            ])
                .toArray(),
            ordersCol
                .aggregate([
                {
                    $match: {
                        sellerId: sellerOid,
                        createdAt: { $gte: since },
                        paymentStatus: { $in: ["paid", "completed"] },
                    },
                },
                {
                    $group: {
                        _id: {
                            year: { $year: "$createdAt" },
                            month: { $month: "$createdAt" },
                        },
                        orders: { $sum: 1 },
                        revenue: { $sum: "$amount" },
                    },
                },
                {
                    $project: {
                        _id: 0,
                        year: "$_id.year",
                        month: "$_id.month",
                        orders: 1,
                        revenue: 1,
                    },
                },
                { $sort: { year: 1, month: 1 } },
            ])
                .toArray(),
            ordersCol
                .aggregate([
                { $match: { sellerId: sellerOid } },
                { $sort: { createdAt: -1 } },
                { $limit: 5 },
                {
                    $lookup: {
                        from: "listings",
                        localField: "listingId",
                        foreignField: "_id",
                        as: "listing",
                        pipeline: [{ $project: { title: 1, images: 1, price: 1 } }],
                    },
                },
                { $unwind: { path: "$listing", preserveNullAndEmptyArrays: true } },
                {
                    $lookup: {
                        from: "users",
                        localField: "buyerId",
                        foreignField: "_id",
                        as: "buyer",
                        pipeline: [{ $project: { name: 1, email: 1, avatar: 1, profileImage: 1 } }],
                    },
                },
                { $unwind: { path: "$buyer", preserveNullAndEmptyArrays: true } },
            ])
                .toArray(),
        ]);
        const listingCounts = {
            active: 0,
            approved: 0,
            pending: 0,
            sold: 0,
            rejected: 0,
        };
        let totalListings = 0;
        for (const row of listingStatusAgg) {
            const count = Number(row.count ?? 0);
            listingCounts[String(row.status)] = count;
            totalListings += count;
        }
        const orderSummary = orderStatsAgg[0] ?? {
            totalOrders: 0,
            totalSalesRevenue: 0,
            pendingShipments: 0,
        };
        successResponse(res, {
            overview: {
                totalListings,
                listingCounts,
                totalOrdersReceived: orderSummary.totalOrders,
                totalSalesRevenue: orderSummary.totalSalesRevenue,
                pendingShipments: orderSummary.pendingShipments,
            },
            monthlySalesTrends: monthlySalesAgg,
            recentOrders,
        }, "Seller analytics fetched successfully");
    }
    catch (error) {
        console.error("Seller analytics error:", error);
        errorResponse(res, "Internal server error", 500);
    }
}
/**
 * Challenge 4: User (Buyer) Dashboard Analytics using MongoDB Aggregation Pipelines.
 */
export async function getUserAnalytics(req, res) {
    try {
        const userOid = toObjectId(req.user?.id);
        if (!userOid) {
            errorResponse(res, "Unauthorized", 401);
            return;
        }
        const ordersCol = getCollection("orders");
        const favoritesCol = getCollection("favorites");
        const reviewsCol = getCollection("reviews");
        const [orderStatsAgg, wishlistCount, recentOrders, recentReviews] = await Promise.all([
            ordersCol
                .aggregate([
                { $match: { buyerId: userOid } },
                {
                    $group: {
                        _id: null,
                        totalOrders: { $sum: 1 },
                        totalAmountSpent: {
                            $sum: {
                                $cond: [
                                    { $in: ["$paymentStatus", ["paid", "completed"]] },
                                    "$amount",
                                    0,
                                ],
                            },
                        },
                    },
                },
                { $project: { _id: 0, totalOrders: 1, totalAmountSpent: 1 } },
            ])
                .toArray(),
            favoritesCol.countDocuments({ userId: userOid }),
            ordersCol
                .aggregate([
                { $match: { buyerId: userOid } },
                { $sort: { createdAt: -1 } },
                { $limit: 5 },
                {
                    $lookup: {
                        from: "listings",
                        localField: "listingId",
                        foreignField: "_id",
                        as: "listing",
                        pipeline: [{ $project: { title: 1, images: 1, price: 1 } }],
                    },
                },
                { $unwind: { path: "$listing", preserveNullAndEmptyArrays: true } },
            ])
                .toArray(),
            reviewsCol
                .aggregate([
                { $match: { $or: [{ reviewerId: userOid }, { userId: userOid }] } },
                { $sort: { createdAt: -1 } },
                { $limit: 5 },
                {
                    $lookup: {
                        from: "listings",
                        localField: "listingId",
                        foreignField: "_id",
                        as: "listing",
                        pipeline: [{ $project: { title: 1, images: 1 } }],
                    },
                },
                { $unwind: { path: "$listing", preserveNullAndEmptyArrays: true } },
            ])
                .toArray(),
        ]);
        const orderSummary = orderStatsAgg[0] ?? {
            totalOrders: 0,
            totalAmountSpent: 0,
        };
        successResponse(res, {
            overview: {
                totalOrders: orderSummary.totalOrders,
                totalAmountSpent: orderSummary.totalAmountSpent,
                wishlistCount,
            },
            recentOrders,
            recentReviews,
        }, "User analytics fetched successfully");
    }
    catch (error) {
        console.error("User analytics error:", error);
        errorResponse(res, "Internal server error", 500);
    }
}
//# sourceMappingURL=admin.controller.js.map