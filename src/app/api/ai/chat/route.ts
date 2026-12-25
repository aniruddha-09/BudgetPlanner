import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  stepCountIs,
  streamText,
  toUIMessageStream,
  type UIMessage,
} from "ai";
import { requireUserId, unauthorized, badRequest } from "@/lib/auth-guard";
import { chatRequestSchema } from "@/lib/ai-schemas";
import { checkAiRateLimit, rateLimitedResponse } from "@/lib/ai-rate-limit";
import { aiAbortSignal, gatewayAvailable, getLanguageModel } from "@/lib/ai-model";
import { createBudgetTools } from "@/server/ai-tools";
import { buildOfflineChatAnswer } from "@/server/ai-chat-fallback";

export const maxDuration = 30;

function lastUserText(messages: UIMessage[]) {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message.role !== "user") continue;
    const text = message.parts
      .filter((part) => part.type === "text")
      .map((part) => ("text" in part ? part.text : ""))
      .join(" ")
      .trim();
    if (text) return text;
  }
  return "";
}

function fallbackStream(text: string) {
  const stream = createUIMessageStream({
    execute: ({ writer }) => {
      writer.write({ type: "start" });
      writer.write({ type: "text-start", id: "answer" });
      writer.write({ type: "text-delta", id: "answer", delta: text });
      writer.write({ type: "text-end", id: "answer" });
    },
  });
  return createUIMessageStreamResponse({ stream });
}

export async function POST(request: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const limited = checkAiRateLimit(userId, "chat");
  if (!limited.ok) return rateLimitedResponse(limited.retryAfterMs);

  const parsed = chatRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return badRequest("Invalid chat payload", parsed.error.flatten());
  }

  const messages = parsed.data.messages as UIMessage[];
  const question = lastUserText(messages);

  if (!(await gatewayAvailable())) {
    const fallback = await buildOfflineChatAnswer(userId, question);
    return fallbackStream(fallback.text);
  }

  try {
    const result = streamText({
      model: getLanguageModel(),
      abortSignal: aiAbortSignal(),
      stopWhen: stepCountIs(5),
      instructions: [
        "You are a careful personal finance assistant for one signed-in user.",
        "Use the provided tools for every factual question. Never invent balances.",
        "Amounts are Indian rupees. Keep answers short and specific.",
        "Do not mention other users or internal identifiers.",
      ].join(" "),
      messages: await convertToModelMessages(messages),
      tools: createBudgetTools(userId),
    });

    return createUIMessageStreamResponse({
      stream: toUIMessageStream({ stream: result.stream }),
    });
  } catch {
    const fallback = await buildOfflineChatAnswer(userId, question);
    return fallbackStream(fallback.text);
  }
}
