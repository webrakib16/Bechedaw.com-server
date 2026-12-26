import type { Request, Response } from "express";
import type { Filter } from "mongodb";
import { getCollection, toObjectId } from "../../../config/Database.js";
import { getParam } from "../../../utils/params.js";
import { errorResponse, notFoundResponse, successResponse } from "../../../utils/apiResponse.js";
import type { IListing } from "../../listings/Models/Listing.js";
import type { IUser } from "../../users/Models/User.js";
import type { IInquiry } from "../Models/Inquiry.js";
import { createInquirySchema, replyInquirySchema } from "../validation/inquiry.validation.js";

export async function createInquiry(req: Request, res: Response): Promise<void> {
  try {
    const parsed = createInquirySchema.safeParse(req.body);
    if (!parsed.success) {
      errorResponse(res, "Validation failed", 400, parsed.error.flatten().fieldErrors);
      return;
    }

    const buyerId = toObjectId(req.user?.id);
    if (!buyerId) {
      errorResponse(res, "Unauthorized", 401);
      return;
    }

    const listingId = toObjectId(parsed.data.listingId);
    if (!listingId) {
      errorResponse(res, "Invalid listing ID", 400);
      return;
    }

    const listing = await getCollection<IListing>("listings").findOne({ _id: listingId });
    if (!listing || (listing.status !== "approved" && listing.status !== "active")) {
      notFoundResponse(res, "Listing is not available for inquiries");
      return;
    }

    if (listing.sellerId.toString() === buyerId.toString()) {
      errorResponse(res, "You cannot send an inquiry on your own listing", 400);
      return;
    }

    const inquiries = getCollection<IInquiry>("inquiries");

    // Abuse prevention: max 5 open questions per buyer per listing
    const openCount = await inquiries.countDocuments({
      listingId,
      buyerId,
      status: "open",
    });
    if (openCount >= 5) {
      errorResponse(
        res,
        "You already have 5 unanswered questions on this listing. Please wait for a reply.",
        429
      );
      return;
    }

    // Duplicate prevention: same question text in last 24h
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const duplicate = await inquiries.findOne({
      listingId,
      buyerId,
      question: parsed.data.question,
      createdAt: { $gte: since },
    });
    if (duplicate) {
      errorResponse(res, "You already submitted this question recently.", 409);
      return;
    }

    const buyer = await getCollection<IUser>("users").findOne(
      { _id: buyerId },
      { projection: { name: 1 } }
    );

    const now = new Date();
    const doc: IInquiry = {
      listingId,
      sellerId: listing.sellerId,
      buyerId,
      buyerName: buyer?.name?.trim() || "Buyer",
      question: parsed.data.question,
      status: "open",
      createdAt: now,
      updatedAt: now,
    };

    const result = await inquiries.insertOne(doc);
    successResponse(
      res,
      { ...doc, _id: result.insertedId },
      "Your question has been sent to the seller.",
      201
    );
  } catch (error) {
    console.error("Create inquiry error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function getListingInquiries(req: Request, res: Response): Promise<void> {
  try {
    const listingId = toObjectId(getParam(req.params.id));
    if (!listingId) {
      errorResponse(res, "Invalid listing ID", 400);
      return;
    }

    const listing = await getCollection<IListing>("listings").findOne({ _id: listingId });
    if (!listing) {
      notFoundResponse(res, "Listing not found");
      return;
    }

    const viewerId = req.user?.id;
    const isAdmin = req.user?.role === "admin";
    const isSeller = viewerId === listing.sellerId.toString();

    const inquiries = getCollection<IInquiry>("inquiries");
    let filter: Filter<IInquiry>;
    if (isSeller || isAdmin) {
      filter = { listingId };
    } else if (viewerId) {
      const buyerOid = toObjectId(viewerId);
      const visible: Filter<IInquiry>[] = [{ status: "answered" }];
      if (buyerOid) visible.push({ buyerId: buyerOid });
      filter = { listingId, $or: visible };
    } else {
      filter = { listingId, status: "answered" };
    }

    const docs = await inquiries.find(filter).sort({ createdAt: -1 }).limit(50).toArray();
    successResponse(res, docs, "Listing inquiries fetched successfully");
  } catch (error) {
    console.error("Get listing inquiries error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function replyToInquiry(req: Request, res: Response): Promise<void> {
  try {
    const inquiryId = toObjectId(getParam(req.params.id));
    if (!inquiryId) {
      errorResponse(res, "Invalid inquiry ID", 400);
      return;
    }

    const parsed = replyInquirySchema.safeParse(req.body);
    if (!parsed.success) {
      errorResponse(res, "Validation failed", 400, parsed.error.flatten().fieldErrors);
      return;
    }

    const inquiries = getCollection<IInquiry>("inquiries");
    const inquiry = await inquiries.findOne({ _id: inquiryId });
    if (!inquiry) {
      notFoundResponse(res, "Inquiry not found");
      return;
    }

    const isSeller = req.user?.id === inquiry.sellerId.toString();
    const isAdmin = req.user?.role === "admin";
    if (!isSeller && !isAdmin) {
      errorResponse(res, "Not authorized to reply to this inquiry", 403);
      return;
    }

    const now = new Date();
    const updated = await inquiries.findOneAndUpdate(
      { _id: inquiryId },
      {
        $set: {
          reply: parsed.data.reply,
          repliedAt: now,
          status: "answered",
          updatedAt: now,
        },
      },
      { returnDocument: "after" }
    );

    successResponse(res, updated, "Reply posted successfully");
  } catch (error) {
    console.error("Reply inquiry error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}
