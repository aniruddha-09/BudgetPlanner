import { requireUserId, unauthorized } from "@/lib/auth-guard";
import { forceAiFallback, gatewayAvailable, getAiModelId } from "@/lib/ai-model";

export async function GET() {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const live = await gatewayAvailable();
  return Response.json({
    mode: live ? "model" : "fallback",
    forcedFallback: forceAiFallback(),
    model: getAiModelId(),
  });
}
