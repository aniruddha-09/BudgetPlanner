import { requireUserId, unauthorized } from "@/lib/auth-guard";
import { canAttemptModel, forceAiFallback, getAiModelId } from "@/lib/ai-model";

export async function GET() {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  return Response.json({
    mode: canAttemptModel() ? "model" : "fallback",
    forcedFallback: forceAiFallback(),
    model: getAiModelId(),
  });
}
