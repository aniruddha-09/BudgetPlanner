import { generateText, type LanguageModel } from "ai";

let testModel: LanguageModel | null = null;
let gatewayProbe: { ok: boolean; checkedAt: number } | null = null;
const GATEWAY_PROBE_TTL_MS = 60_000;

export function getAiModelId() {
  return process.env.AI_MODEL?.trim() || "openai/gpt-4o-mini";
}

export function forceAiFallback() {
  return process.env.AI_FORCE_FALLBACK === "1" || process.env.AI_FORCE_FALLBACK === "true";
}

export function canAttemptModel() {
  if (forceAiFallback()) return false;
  if (testModel) return true;
  return Boolean(
    process.env.AI_GATEWAY_API_KEY ||
      process.env.VERCEL_OIDC_TOKEN ||
      process.env.VERCEL,
  );
}

export function getLanguageModel(): LanguageModel {
  if (testModel) return testModel;
  return getAiModelId();
}

export async function gatewayAvailable() {
  if (!canAttemptModel()) return false;
  if (testModel) return true;
  if (gatewayProbe && Date.now() - gatewayProbe.checkedAt < GATEWAY_PROBE_TTL_MS) {
    return gatewayProbe.ok;
  }

  try {
    await generateText({
      model: getLanguageModel(),
      prompt: "Reply with OK.",
      maxOutputTokens: 4,
      abortSignal: AbortSignal.timeout(8_000),
    });
    gatewayProbe = { ok: true, checkedAt: Date.now() };
    return true;
  } catch {
    gatewayProbe = { ok: false, checkedAt: Date.now() };
    return false;
  }
}

export function setTestLanguageModel(model: LanguageModel | null) {
  testModel = model;
}

export const AI_TIMEOUT_MS = 15_000;

export function aiAbortSignal() {
  return AbortSignal.timeout(AI_TIMEOUT_MS);
}
