"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import ReactMarkdown from "react-markdown";
import { Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SourceBadge } from "@/components/source-badge";
import { formatINR } from "@/lib/money";
import { cn } from "@/lib/utils";

const PROMPTS = [
  "Where did I overspend this month?",
  "Compare groceries vs last 3 months",
  "How can I save ₹5,000 next month?",
];

function messageText(message: UIMessage) {
  return message.parts
    .filter((part) => part.type === "text")
    .map((part) => ("text" in part ? part.text : ""))
    .join("");
}

function ToolCard({ part }: { part: UIMessage["parts"][number] }) {
  if (!part.type.startsWith("tool-") || !("output" in part) || !part.output) return null;
  const output = part.output as {
    items?: Array<Record<string, unknown>>;
    month?: string;
  };
  if (!output.items?.length) return null;

  return (
    <div className="mt-2 rounded-xl border border-border bg-background/70 p-2 text-xs">
      <p className="mb-1 font-medium capitalize">{part.type.replace("tool-", "").replace(/([A-Z])/g, " $1")}</p>
      <ul className="space-y-1">
        {output.items.slice(0, 5).map((item, index) => {
          const label = String(item.name ?? item.category ?? item.month ?? item.note ?? `Row ${index + 1}`);
          const amount = Number(item.amount ?? item.spent ?? item.net ?? 0);
          const max = Math.max(
            ...output.items!.map((row) => Number(row.amount ?? row.spent ?? row.net ?? 0)),
            1,
          );
          return (
            <li key={`${label}-${index}`}>
              <div className="flex justify-between gap-2">
                <span className="truncate text-muted-foreground">{label}</span>
                <span className="tabular font-medium">{formatINR(amount)}</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(8, (amount / max) * 100)}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function AssistantPanel({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [input, setInput] = useState("");
  const [source, setSource] = useState<"model" | "fallback">("fallback");
  const scroller = useRef<HTMLDivElement>(null);
  const transport = useMemo(
    () => new DefaultChatTransport({ api: "/api/ai/chat" }),
    [],
  );
  const { messages, sendMessage, status } = useChat({ transport });

  useEffect(() => {
    fetch("/api/ai/status")
      .then((response) => (response.ok ? response.json() : null))
      .then((payload) => {
        setSource(payload?.mode === "model" ? "model" : "fallback");
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [messages, status]);

  function submit(text: string) {
    const value = text.trim();
    if (!value || status !== "ready") return;
    void sendMessage({ text: value });
    setInput("");
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    submit(input);
  }

  return (
    <>
      {open ? (
        <button
          className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[2px]"
          aria-label="Dismiss assistant"
          onClick={() => onOpenChange(false)}
        />
      ) : null}
      <aside
        className={cn(
          "fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-border bg-card shadow-2xl transition-transform duration-300",
          open ? "translate-x-0" : "translate-x-full",
        )}
        aria-hidden={!open}
        data-testid="assistant-panel"
      >
        <div className="relative overflow-hidden border-b border-border px-4 py-4">
          <div className="absolute inset-0 bg-gradient-to-r from-teal-500/15 via-transparent to-sky-500/10" />
          <div className="relative flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <p className="font-semibold tracking-tight">Money assistant</p>
                <p className="text-xs text-muted-foreground">Answers from your own transactions</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <SourceBadge source={source} />
              <Button type="button" variant="ghost" size="icon" aria-label="Close assistant" onClick={() => onOpenChange(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>

        <div ref={scroller} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
          {messages.length === 0 ? (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Try a question about this month.</p>
              {PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  className="block w-full rounded-xl border border-border bg-muted/40 px-3 py-2 text-left text-sm hover:bg-muted"
                  onClick={() => submit(prompt)}
                >
                  {prompt}
                </button>
              ))}
            </div>
          ) : null}

          {messages.map((message) => (
            <div
              key={message.id}
              className={cn(
                "max-w-[92%] rounded-2xl px-3 py-2 text-sm leading-6",
                message.role === "user" ? "ml-auto bg-primary text-primary-foreground" : "bg-muted/70",
              )}
            >
              {message.role === "user" ? (
                messageText(message)
              ) : (
                <div className="prose-sm [&_ul]:list-disc [&_ul]:pl-4 [&_strong]:font-semibold">
                  <ReactMarkdown>{messageText(message)}</ReactMarkdown>
                  {message.parts.map((part, index) => (
                    <ToolCard key={`${message.id}-${index}`} part={part} />
                  ))}
                </div>
              )}
            </div>
          ))}

          {status === "submitted" || status === "streaming" ? (
            <div className="flex items-center gap-1 px-1" aria-label="Assistant is typing">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary [animation-delay:-0.2s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary [animation-delay:-0.1s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary" />
            </div>
          ) : null}
        </div>

        <form className="border-t border-border p-3" onSubmit={onSubmit}>
          <div className="flex gap-2">
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Ask about spending or budgets"
              className="h-11 flex-1 rounded-xl border border-border bg-background px-3 text-sm outline-none"
              aria-label="Ask the money assistant"
            />
            <Button type="submit" disabled={status !== "ready" || !input.trim()}>
              Send
            </Button>
          </div>
        </form>
      </aside>
    </>
  );
}
