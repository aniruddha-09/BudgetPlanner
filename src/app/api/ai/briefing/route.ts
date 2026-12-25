import { requireUserId, unauthorized, badRequest } from "@/lib/auth-guard";
import { briefingRequestSchema } from "@/lib/ai-schemas";
import { checkAiRateLimit, rateLimitedResponse } from "@/lib/ai-rate-limit";
import { getMonthlyBriefing } from "@/server/ai-briefing";

export async function GET(request: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const limited = checkAiRateLimit(userId, "briefing");
  if (!limited.ok) return rateLimitedResponse(limited.retryAfterMs);

  const url = new URL(request.url);
  const parsed = briefingRequestSchema.safeParse({
    month: url.searchParams.get("month") ?? undefined,
  });
  if (!parsed.success) {
    return badRequest("Invalid month", parsed.error.flatten());
  }

  const briefing = await getMonthlyBriefing(userId, parsed.data.month, false);
  return Response.json(briefing);
}

export async function POST(request: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const limited = checkAiRateLimit(userId, "briefing");
  if (!limited.ok) return rateLimitedResponse(limited.retryAfterMs);

  const parsed = briefingRequestSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return badRequest("Invalid briefing request", parsed.error.flatten());
  }

  const briefing = await getMonthlyBriefing(userId, parsed.data.month, parsed.data.regenerate ?? true);
  return Response.json(briefing);
}
