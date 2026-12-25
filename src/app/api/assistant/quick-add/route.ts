import { prisma } from "@/lib/prisma";
import { requireUserId, unauthorized, badRequest } from "@/lib/auth-guard";
import { parseQuickAddText } from "@/lib/quick-add";
import { checkAiRateLimit, rateLimitedResponse } from "@/lib/ai-rate-limit";
import { suggestCategoryFromHistory } from "@/server/history-category";
import { z } from "zod";

const requestSchema = z.object({
  text: z.string().trim().min(2).max(240),
});

export async function POST(request: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const limited = checkAiRateLimit(userId, "quick-add");
  if (!limited.ok) return rateLimitedResponse(limited.retryAfterMs);

  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return badRequest("Enter a short transaction phrase", parsed.error.flatten());
  }

  const categories = await prisma.category.findMany({
    where: { userId },
    select: { id: true, name: true, type: true },
  });
  if (categories.length === 0) {
    return badRequest("Add a category before using quick add");
  }

  const history = await suggestCategoryFromHistory(userId, parsed.data.text, categories);
  const draft = parseQuickAddText(parsed.data.text, categories, new Date(), history);
  if (!draft) {
    return badRequest("Could not find an amount in that phrase");
  }

  return Response.json(draft);
}
