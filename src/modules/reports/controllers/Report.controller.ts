import type { Request, Response } from "express";
import { ObjectId, type Filter } from "mongodb";
import { getCollection, toObjectId } from "../../../config/Database.js";
import { getParam, getQueryString } from "../../../utils/params.js";
import { errorResponse, notFoundResponse, successResponse } from "../../../utils/apiResponse.js";
import type { IListing } from "../../listings/Models/Listing.js";
import type { IUser } from "../../users/Models/User.js";
import type { IReport, ReportStatus } from "../Models/Report.js";
import { createReportSchema, updateReportSchema } from "../validation/report.validation.js";

const VALID_STATUSES: ReportStatus[] = ["pending", "reviewed", "resolved", "dismissed"];

export async function createReport(req: Request, res: Response): Promise<void> {
  try {
    const parsed = createReportSchema.safeParse(req.body);
    if (!parsed.success) {
      errorResponse(res, "Validation failed", 400, parsed.error.flatten().fieldErrors);
      return;
    }

    const reporterId = toObjectId(req.user?.id);
    if (!reporterId) {
      errorResponse(res, "Unauthorized", 401);
      return;
    }

    const listingId = toObjectId(parsed.data.listingId);
    if (!listingId) {
      errorResponse(res, "Invalid listing ID", 400);
      return;
    }

    const listing = await getCollection<IListing>("listings").findOne({ _id: listingId });
    if (!listing) {
      notFoundResponse(res, "Listing not found");
      return;
    }

    if (listing.sellerId.toString() === reporterId.toString()) {
      errorResponse(res, "You cannot report your own listing", 400);
      return;
    }

    const reports = getCollection<IReport>("reports");

    // Duplicate prevention: one active report per user per listing
    const existing = await reports.findOne({
      listingId,
      reporterId,
      status: { $in: ["pending", "reviewed"] },
    });
    if (existing) {
      errorResponse(
        res,
        "You have already reported this listing. Our moderation team is reviewing it.",
        409
      );
      return;
    }

    // Abuse prevention: max 10 reports per user per 24 hours
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const dailyCount = await reports.countDocuments({
      reporterId,
      createdAt: { $gte: since },
    });
    if (dailyCount >= 10) {
      errorResponse(res, "Daily report limit reached. Please try again tomorrow.", 429);
      return;
    }

    const now = new Date();
    const doc: IReport = {
      listingId,
      reporterId,
      sellerId: listing.sellerId,
      reason: parsed.data.reason,
      ...(parsed.data.details ? { details: parsed.data.details } : {}),
      status: "pending",
      createdAt: now,
      updatedAt: now,
    };

    const result = await reports.insertOne(doc);
    successResponse(
      res,
      { ...doc, _id: result.insertedId },
      "Listing report submitted for moderation review.",
      201
    );
  } catch (error) {
    console.error("Create report error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function getReports(req: Request, res: Response): Promise<void> {
  try {
    const page = Math.max(1, Number(getQueryString(req.query.page) ?? 1));
    const limit = Math.min(100, Math.max(1, Number(getQueryString(req.query.limit) ?? 20)));
    const skip = (page - 1) * limit;

    const filter: Filter<IReport> = {};
    const status = getQueryString(req.query.status);
    if (status && VALID_STATUSES.includes(status as ReportStatus)) {
      filter.status = status as ReportStatus;
    }

    const reports = getCollection<IReport>("reports");
    const [docs, total] = await Promise.all([
      reports.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray(),
      reports.countDocuments(filter),
    ]);

    const listingIds = [...new Set(docs.map((d) => d.listingId.toString()))].map(
      (id) => new ObjectId(id)
    );
    const userIds = [
      ...new Set(docs.flatMap((d) => [d.reporterId.toString(), d.sellerId.toString()])),
    ].map((id) => new ObjectId(id));

    const [listingDocs, userDocs] = await Promise.all([
      listingIds.length > 0
        ? getCollection<IListing>("listings")
            .find(
              { _id: { $in: listingIds } },
              { projection: { title: 1, images: 1, status: 1, price: 1 } }
            )
            .toArray()
        : Promise.resolve([]),
      userIds.length > 0
        ? getCollection<IUser>("users")
            .find(
              { _id: { $in: userIds } },
              { projection: { name: 1, email: 1, businessName: 1 } }
            )
            .toArray()
        : Promise.resolve([]),
    ]);

    const listingMap = new Map(listingDocs.map((l) => [l._id.toString(), l]));
    const userMap = new Map(userDocs.map((u) => [u._id.toString(), u]));

    const items = docs.map((doc) => ({
      ...doc,
      listing: listingMap.get(doc.listingId.toString()) ?? null,
      reporter: userMap.get(doc.reporterId.toString()) ?? null,
      seller: userMap.get(doc.sellerId.toString()) ?? null,
    }));

    successResponse(
      res,
      {
        items,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      },
      "Reports fetched successfully"
    );
  } catch (error) {
    console.error("Get reports error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function updateReport(req: Request, res: Response): Promise<void> {
  try {
    const reportId = toObjectId(getParam(req.params.id));
    if (!reportId) {
      errorResponse(res, "Invalid report ID", 400);
      return;
    }

    const parsed = updateReportSchema.safeParse(req.body);
    if (!parsed.success) {
      errorResponse(res, "Validation failed", 400, parsed.error.flatten().fieldErrors);
      return;
    }

    const reports = getCollection<IReport>("reports");
    const report = await reports.findOne({ _id: reportId });
    if (!report) {
      notFoundResponse(res, "Report not found");
      return;
    }

    const adminId = toObjectId(req.user?.id);
    const now = new Date();
    const updated = await reports.findOneAndUpdate(
      { _id: reportId },
      {
        $set: {
          status: parsed.data.status,
          ...(parsed.data.adminNote !== undefined ? { adminNote: parsed.data.adminNote } : {}),
          ...(adminId ? { reviewedBy: adminId } : {}),
          reviewedAt: now,
          updatedAt: now,
        },
      },
      { returnDocument: "after" }
    );

    if (parsed.data.archiveListing) {
      await getCollection<IListing>("listings").updateOne(
        { _id: report.listingId },
        {
          $set: {
            status: "rejected",
            isFeatured: false,
            rejectionReason: parsed.data.adminNote || "Removed following moderation report",
            updatedAt: now,
          },
        }
      );
    }

    successResponse(res, updated, "Report updated successfully");
  } catch (error) {
    console.error("Update report error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}
