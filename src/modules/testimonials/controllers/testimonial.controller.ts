import { Request, Response } from "express";
import { z } from "zod";
import type { ITestimonial } from "../Models/Testimonial.js";
import { getCollection, toObjectId } from "../../../config/Database.js";
import { getParam, getQueryString } from "../../../utils/params.js";
import { errorResponse, notFoundResponse, successResponse } from "../../../utils/apiResponse.js";

const createTestimonialSchema = z.object({
  content: z.string().min(10).max(600),
  rating: z.number().int().min(1).max(5),
});

const moderateTestimonialSchema = z.object({
  isApproved: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
});

export async function getTestimonials(req: Request, res: Response): Promise<void> {
  try {
    const isAdmin = req.user?.role === "admin";
    const limit = Math.min(50, Math.max(1, Number(getQueryString(req.query.limit) ?? 12)));
    const includeAll = isAdmin && getQueryString(req.query.all) === "true";

    const testimonialsCol = getCollection<ITestimonial>("testimonials");
    const match = includeAll ? {} : { isApproved: true };

    const items = await testimonialsCol
      .aggregate([
        { $match: match },
        { $sort: { isFeatured: -1, createdAt: -1 } },
        { $limit: limit },
        {
          $lookup: {
            from: "users",
            localField: "userId",
            foreignField: "_id",
            as: "user",
            pipeline: [{ $project: { name: 1, avatar: 1, profileImage: 1, role: 1 } }],
          },
        },
        { $unwind: { path: "$user", preserveNullAndEmptyArrays: true } },
      ])
      .toArray();

    successResponse(res, items, "Testimonials fetched successfully");
  } catch (error) {
    console.error("Get testimonials error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function createTestimonial(req: Request, res: Response): Promise<void> {
  try {
    const parsed = createTestimonialSchema.safeParse(req.body);
    if (!parsed.success) {
      errorResponse(res, "Validation failed", 400, parsed.error.flatten().fieldErrors);
      return;
    }

    const userOid = toObjectId(req.user?.id);
    if (!userOid) {
      errorResponse(res, "Unauthorized", 401);
      return;
    }

    const now = new Date();
    const testimonialsCol = getCollection<ITestimonial>("testimonials");
    const insertResult = await testimonialsCol.insertOne({
      userId: userOid,
      content: parsed.data.content.trim(),
      rating: parsed.data.rating,
      isApproved: false,
      isFeatured: false,
      createdAt: now,
      updatedAt: now,
    });

    const created = await testimonialsCol.findOne({ _id: insertResult.insertedId });
    successResponse(res, created, "Testimonial submitted for approval", 201);
  } catch (error) {
    console.error("Create testimonial error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function moderateTestimonial(req: Request, res: Response): Promise<void> {
  try {
    const oid = toObjectId(getParam(req.params.id));
    if (!oid) {
      errorResponse(res, "Invalid testimonial ID format", 400);
      return;
    }

    const parsed = moderateTestimonialSchema.safeParse(req.body);
    if (!parsed.success) {
      errorResponse(res, "Validation failed", 400, parsed.error.flatten().fieldErrors);
      return;
    }

    const testimonialsCol = getCollection<ITestimonial>("testimonials");
    const updated = await testimonialsCol.findOneAndUpdate(
      { _id: oid },
      { $set: { ...parsed.data, updatedAt: new Date() } },
      { returnDocument: "after" }
    );

    if (!updated) {
      notFoundResponse(res, "Testimonial not found");
      return;
    }

    successResponse(res, updated, "Testimonial updated successfully");
  } catch (error) {
    console.error("Moderate testimonial error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}

export async function deleteTestimonial(req: Request, res: Response): Promise<void> {
  try {
    const oid = toObjectId(getParam(req.params.id));
    if (!oid) {
      errorResponse(res, "Invalid testimonial ID format", 400);
      return;
    }

    const testimonialsCol = getCollection<ITestimonial>("testimonials");
    const deleted = await testimonialsCol.findOneAndDelete({ _id: oid });
    if (!deleted) {
      notFoundResponse(res, "Testimonial not found");
      return;
    }

    successResponse(res, { id: oid.toString() }, "Testimonial deleted successfully");
  } catch (error) {
    console.error("Delete testimonial error:", error);
    errorResponse(res, "Internal server error", 500);
  }
}
