import { prisma } from "@/lib/prisma";
import { requireUserId, unauthorized, badRequest } from "@/lib/auth-guard";
import { suggestCategoryFromText } from "@/lib/quick-add";
import { checkAiRateLimit, rateLimitedResponse } from "@/lib/ai-rate-limit";
import { suggestCategoryFromHistory } from "@/server/history-category";
import { z } from "zod";

const requestSchema = z.object({
  text: z.string().trim().min(1).max(200),
  type: z.enum(["INCOME", "EXPENSE"]).optional(),
});

export async function POST(request: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const limited = checkAiRateLimit(userId, "suggest-category");
  if (!limited.ok) return rateLimitedResponse(limited.retryAfterMs);

  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return badRequest("Enter a description to categorise", parsed.error.flatten());
  }

  const categories = await prisma.category.findMany({
    where: { userId, ...(parsed.data.type ? { type: parsed.data.type } : {}) },
    select: { id: true, name: true, type: true },
  });

  const history = await suggestCategoryFromHistory(userId, parsed.data.text, categories);
  if (history) {
    return Response.json({
      categoryId: history.id,
      categoryName: history.name,
      confidence: 0.94,
    });
  }

  const fallback = suggestCategoryFromText(parsed.data.text, categories, parsed.data.type);
  if (!fallback) {
    return badRequest("No categories available");
  }

  return Response.json({
    categoryId: fallback.category.id,
    categoryName: fallback.category.name,
    confidence: fallback.confidence,
  });
}
