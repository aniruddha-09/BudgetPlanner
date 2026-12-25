import { requireUserId, unauthorized, badRequest } from "@/lib/auth-guard";
import { checkAiRateLimit, rateLimitedResponse } from "@/lib/ai-rate-limit";
import { getMonthlyBriefing } from "@/server/briefing";
import { z } from "zod";

const briefingSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/).optional(),
  regenerate: z.boolean().optional(),
});

export async function GET(request: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const limited = checkAiRateLimit(userId, "briefing");
  if (!limited.ok) return rateLimitedResponse(limited.retryAfterMs);

  const url = new URL(request.url);
  const parsed = briefingSchema.safeParse({
    month: url.searchParams.get("month") ?? undefined,
  });
  if (!parsed.success) {
    return badRequest("Invalid month", parsed.error.flatten());
  }

  return Response.json(await getMonthlyBriefing(userId, parsed.data.month, false));
}

export async function POST(request: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const limited = checkAiRateLimit(userId, "briefing");
  if (!limited.ok) return rateLimitedResponse(limited.retryAfterMs);

  const parsed = briefingSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return badRequest("Invalid briefing request", parsed.error.flatten());
  }

  return Response.json(await getMonthlyBriefing(userId, parsed.data.month, parsed.data.regenerate ?? true));
}
