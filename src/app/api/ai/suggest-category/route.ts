import { generateObject } from "ai";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUserId, unauthorized, badRequest } from "@/lib/auth-guard";
import { suggestCategoryFromText } from "@/lib/ai-fallbacks";
import { suggestCategoryRequestSchema } from "@/lib/ai-schemas";
import { checkAiRateLimit, rateLimitedResponse } from "@/lib/ai-rate-limit";
import { aiAbortSignal, gatewayAvailable, getLanguageModel } from "@/lib/ai-model";

const suggestionSchema = z.object({
  category: z.string().trim().min(1).max(40),
  confidence: z.number().min(0).max(1),
});

export async function POST(request: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const limited = checkAiRateLimit(userId, "suggest-category");
  if (!limited.ok) return rateLimitedResponse(limited.retryAfterMs);

  const parsed = suggestCategoryRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return badRequest("Enter a description to categorise", parsed.error.flatten());
  }

  const categories = await prisma.category.findMany({
    where: { userId, ...(parsed.data.type ? { type: parsed.data.type } : {}) },
    select: { id: true, name: true, type: true },
  });

  const fallback = suggestCategoryFromText(parsed.data.text, categories, parsed.data.type);
  if (!fallback) {
    return badRequest("No categories available");
  }

  if (await gatewayAvailable()) {
    try {
      const result = await generateObject({
        model: getLanguageModel(),
        schema: suggestionSchema,
        abortSignal: aiAbortSignal(),
        prompt: [
          "Pick the best category for this transaction description.",
          `Description: ${parsed.data.text}`,
          `Categories: ${categories.map((category) => category.name).join(", ")}`,
        ].join("\n"),
      });
      const match = categories.find(
        (category) => category.name.toLowerCase() === result.object.category.toLowerCase(),
      );
      if (match) {
        return Response.json({
          categoryId: match.id,
          categoryName: match.name,
          confidence: result.object.confidence,
          source: "model",
        });
      }
    } catch {
      // Fall through to keyword matching.
    }
  }

  return Response.json({
    categoryId: fallback.category.id,
    categoryName: fallback.category.name,
    confidence: fallback.confidence,
    source: "fallback",
  });
}
