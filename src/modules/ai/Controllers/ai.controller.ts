import { Request, Response } from "express";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { chatMessageSchema } from "../validation/ai.validation.js";
import type { IListing } from "../../listings/Models/Listing.js";
import type { ICategory } from "../../categories/Models/Category.js";
import { getCollection } from "../../../config/Database.js";
import { env } from "../../../config/env.js";
import { errorResponse, successResponse } from "../../../utils/apiResponse.js";

const SYSTEM_INSTRUCTION = `You are "Bechedaw Assistant", the official AI shopping assistant for Bechedaw.com — a trusted community marketplace for buying and selling pre-owned goods in Bangladesh.

Rules you MUST follow:
1. Recommend ONLY listings that appear in the "REAL PLATFORM LISTINGS" JSON context provided to you.
2. NEVER invent listings, prices, seller details, links, or availability that are not in the provided context.
3. If no matching listing exists in the context, politely tell the user and suggest browsing related categories or adjusting their search/budget.
4. Explain product conditions (new, like-new, used, refurbished), fair pricing tips, and platform workflows clearly.
5. Help with FAQs:
   - Buying: Browse approved listings -> Buy Now -> Confirm shipping -> Secure payment via Stripe -> Track order -> Mark delivered -> Leave a review.
   - Selling: Register with "I want to Sell" or apply via Become a Seller -> Admin approves seller -> Create listing -> Admin approves listing -> Visible on marketplace.
   - Payments: Handled securely on the backend via Stripe; duplicate payments are prevented.
   - Reviews: Allowed once per order, only after the order is marked delivered.
6. Keep responses helpful, concise, friendly, and formatted neatly in plain text or short bullet points. Use BDT for currency unless stated otherwise.`;

/**
 * Extract lightweight search terms and optional max price from the user prompt
 * so we ground Gemini with the most relevant real MongoDB listings.
 */
function extractSearchHints(message: string): { keywords: string[]; maxPrice?: number } {
  const lower = message.toLowerCase();

  // Extract patterns like "under 30000", "under 30,000", "below 5000", "max 15000"
  let maxPrice: number | undefined;
  const priceMatch = lower.match(/(?:under|below|max|within|budget)\s*(?:bdt|tk|৳)?\s*([\d,]+)/i);
  if (priceMatch?.[1]) {
    const parsed = Number(priceMatch[1].replace(/,/g, ""));
    if (!Number.isNaN(parsed) && parsed > 0) {
      maxPrice = parsed;
    }
  }

  const stopWords = new Set([
    "i", "need", "want", "find", "show", "me", "a", "an", "the", "for", "in", "under",
    "below", "above", "with", "and", "or", "is", "are", "can", "you", "to", "of", "on",
    "my", "bdt", "tk", "price", "buy", "looking", "please", "some", "any", "good", "best",
    "cheap", "used", "new", "like", "refurbished", "product", "item", "listing", "listings",
    "how", "what", "about", "does", "work", "bechedaw",
  ]);

  const keywords = lower
    .replace(/[^\w\s-]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length >= 2 && !stopWords.has(word) && !/^\d+$/.test(word))
    .slice(0, 6);

  return { keywords, maxPrice };
}

type HistoryEntry = {
  role: "user" | "model";
  text: string;
};

/**
 * Normalize stored chat history into a valid Gemini conversation history.
 * UI-only assistant greetings at the start are dropped, roles are normalized
 * to user/model, consecutive entries are merged, and the history must start
 * with a user turn and end with a completed model turn.
 */
function normalizeChatHistory(
  history: { role: string; content: string }[] | undefined
): HistoryEntry[] {
  const normalized = (history ?? [])
    .map((entry) => ({
      role: (entry.role === "assistant" || entry.role === "model"
        ? "model"
        : "user") as HistoryEntry["role"],
      text: entry.content.trim(),
    }))
    .filter((entry) => entry.text.length > 0);

  while (normalized.length > 0 && normalized[0].role !== "user") {
    normalized.shift();
  }

  const merged: HistoryEntry[] = [];
  for (const entry of normalized) {
    const previous = merged[merged.length - 1];
    if (previous && previous.role === entry.role) {
      previous.text = `${previous.text}\n\n${entry.text}`;
    } else {
      merged.push({ ...entry });
    }
  }

  while (merged.length > 0 && merged[merged.length - 1].role !== "model") {
    merged.pop();
  }

  return merged.slice(-20);
}

export async function chatWithAssistant(req: Request, res: Response): Promise<void> {
  try {
    const parsed = chatMessageSchema.safeParse(req.body);
    if (!parsed.success) {
      errorResponse(res, "Validation failed", 400, parsed.error.flatten().fieldErrors);
      return;
    }

    if (!env.GEMINI_API_KEY) {
      errorResponse(
        res,
        "Bechedaw Assistant is not configured yet (missing GEMINI_API_KEY).",
        503
      );
      return;
    }

    const { message, history = [] } = parsed.data;
    const { keywords, maxPrice } = extractSearchHints(message);

    const listingsCollection = getCollection<IListing>("listings");
    const categoriesCollection = getCollection<ICategory>("categories");

    // Fetch active categories for safe grounding
    const categories = await categoriesCollection
      .find({ isActive: true }, { projection: { name: 1, slug: 1, description: 1 } })
      .sort({ sortOrder: 1 })
      .limit(20)
      .toArray();

    const categoryMap = new Map(categories.map((c) => [c._id.toString(), c.name]));

    // Build MongoDB query for real approved/active listings only (safe public fields)
    const baseFilter: Record<string, unknown> = {
      status: { $in: ["approved", "active"] },
    };
    if (maxPrice !== undefined) {
      baseFilter.price = { $lte: maxPrice };
    }

    let matchedListings = await (keywords.length > 0
      ? listingsCollection
          .find(
            {
              ...baseFilter,
              $or: keywords.flatMap((kw) => [
                { title: { $regex: kw, $options: "i" } },
                { description: { $regex: kw, $options: "i" } },
                { location: { $regex: kw, $options: "i" } },
              ]),
            },
            {
              projection: {
                title: 1,
                description: 1,
                price: 1,
                condition: 1,
                location: 1,
                categoryId: 1,
                views: 1,
                isFeatured: 1,
              },
            }
          )
          .sort({ isFeatured: -1, views: -1, createdAt: -1 })
          .limit(12)
          .toArray()
      : Promise.resolve([]));

    // Fallback to recent popular approved listings when the keyword search
    // returned none. Flag this so the model never presents them as exact matches.
    let usedPopularFallback = false;
    if (matchedListings.length === 0) {
      usedPopularFallback = true;
      matchedListings = await listingsCollection
        .find(baseFilter, {
          projection: {
            title: 1,
            description: 1,
            price: 1,
            condition: 1,
            location: 1,
            categoryId: 1,
            views: 1,
            isFeatured: 1,
          },
        })
        .sort({ isFeatured: -1, views: -1, createdAt: -1 })
        .limit(10)
        .toArray();
    }

    const safeListingsContext = matchedListings.map((l) => ({
      id: l._id.toString(),
      title: l.title,
      price: l.price,
      condition: l.condition,
      location: l.location,
      category: categoryMap.get(l.categoryId.toString()) ?? "Uncategorized",
      summary: l.description.slice(0, 160),
    }));

    const safeCategoriesContext = categories.map((c) => ({
      id: c._id.toString(),
      name: c.name,
      slug: c.slug,
    }));

    const genAI = new GoogleGenerativeAI(env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({
      model: env.GEMINI_MODEL || "gemini-1.5-flash",
      systemInstruction: SYSTEM_INSTRUCTION,
    });

    const formattedHistory = normalizeChatHistory(history).map((entry) => ({
      role: entry.role,
      parts: [{ text: entry.text }],
    }));

    const chat = model.startChat({ history: formattedHistory });
    const listingMatchNote = usedPopularFallback
      ? "MATCHING NOTE: No exact keyword matches were found for the user's request. The listings below are popular active listings for inspiration only — do NOT claim they match the user's requested product, keywords or budget unless they clearly do. Say that no exact matches were found and present these as optional suggestions."
      : "MATCHING NOTE: The listings below were matched against the user's request keywords.";
    const prompt = [
      `AVAILABLE CATEGORIES (real DB data):`,
      JSON.stringify(safeCategoriesContext),
      ``,
      listingMatchNote,
      `REAL PLATFORM LISTINGS (real DB data, approved & available):`,
      JSON.stringify(safeListingsContext),
      ``,
      `USER MESSAGE:`,
      message,
    ].join("\n");

    const aiResult = await chat.sendMessage(prompt);
    const reply = aiResult.response.text();

    successResponse(
      res,
      {
        reply,
        suggestedListings: safeListingsContext.slice(0, 6),
        categories: safeCategoriesContext,
        listedBy: usedPopularFallback ? "popular-fallback" : "keyword-match",
      },
      "Assistant response generated"
    );
  } catch (error) {
    console.error("AI assistant error:", error);
    errorResponse(
      res,
      "Unable to generate a response right now. Please try again shortly.",
      500
    );
  }
}
