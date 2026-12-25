import { requireUserId, unauthorized, badRequest } from "@/lib/auth-guard";
import { checkAiRateLimit, rateLimitedResponse } from "@/lib/ai-rate-limit";
import { answerFromLedger } from "@/server/assistant";
import { z } from "zod";

const chatSchema = z.object({
  question: z.string().trim().min(2).max(400),
});

export async function POST(request: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const limited = checkAiRateLimit(userId, "chat");
  if (!limited.ok) return rateLimitedResponse(limited.retryAfterMs);

  const parsed = chatSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return badRequest("Ask a short question about your records", parsed.error.flatten());
  }

  const answer = await answerFromLedger(userId, parsed.data.question);
  return Response.json(answer);
}
