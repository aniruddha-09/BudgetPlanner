import { generateObject } from "ai";
import { prisma } from "@/lib/prisma";
import { requireUserId, unauthorized, badRequest } from "@/lib/auth-guard";
import { parseQuickAddText } from "@/lib/ai-fallbacks";
import { quickAddObjectSchema, quickAddRequestSchema } from "@/lib/ai-schemas";
import { checkAiRateLimit, rateLimitedResponse } from "@/lib/ai-rate-limit";
import { aiAbortSignal, gatewayAvailable, getLanguageModel } from "@/lib/ai-model";
import { toISODate } from "@/lib/dates";

export async function POST(request: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const limited = checkAiRateLimit(userId, "quick-add");
  if (!limited.ok) return rateLimitedResponse(limited.retryAfterMs);

  const parsed = quickAddRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return badRequest("Enter a short transaction phrase", parsed.error.flatten());
  }

  const categories = await prisma.category.findMany({
    where: { userId },
    select: { id: true, name: true, type: true },
  });

  const fallback = parseQuickAddText(parsed.data.text, categories);
  if (!fallback) {
    return badRequest("Could not find an amount in that phrase");
  }

  if (await gatewayAvailable()) {
    try {
      const result = await generateObject({
        model: getLanguageModel(),
        schema: quickAddObjectSchema,
        abortSignal: aiAbortSignal(),
        prompt: [
          "Parse a personal finance phrase into one transaction.",
          `Today is ${toISODate(new Date())}.`,
          "Use only these categories:",
          categories.map((category) => `${category.name} (${category.type})`).join(", "),
          `Phrase: ${parsed.data.text}`,
        ].join("\n"),
      });

      const category =
        categories.find(
          (item) =>
            item.name.toLowerCase() === result.object.category.toLowerCase() &&
            item.type === result.object.type,
        ) ?? categories.find((item) => item.name.toLowerCase() === result.object.category.toLowerCase());

      if (category) {
        return Response.json({
          amount: result.object.amount,
          type: category.type,
          categoryId: category.id,
          categoryName: category.name,
          merchant: result.object.merchant,
          date: result.object.date,
          note: result.object.note,
          source: "model",
          confidence: 0.9,
        });
      }
    } catch {
      // Fall through to the deterministic parser.
    }
  }

  return Response.json({
    ...fallback,
    source: "fallback",
  });
}
