"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCurrency } from "@/components/currency-provider";
import { cn } from "@/lib/utils";

const PROMPTS = [
  "Where did I overspend this month?",
  "Compare groceries vs last 3 months",
  "How can I save 5000 next month?",
];

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  cards?: Array<{ title: string; rows: Array<{ label: string; value: number }> }>;
};

export function AssistantPanel({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { format } = useCurrency();
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [messages, pending]);

  async function submit(text: string) {
    const value = text.trim();
    if (!value || pending) return;
    const userMessage: ChatMessage = { id: crypto.randomUUID(), role: "user", text: value };
    setMessages((current) => [...current, userMessage]);
    setInput("");
    setPending(true);
    try {
      const response = await fetch("/api/assistant/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: value }),
      });
      const payload = await response.json();
      setMessages((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          text: response.ok ? payload.text : payload.error ?? "Could not answer that question.",
          cards: payload.cards,
        },
      ]);
    } finally {
      setPending(false);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void submit(input);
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
                <p className="font-semibold tracking-tight">Smart Assistant</p>
                <p className="text-xs text-muted-foreground">Answers from your own records</p>
              </div>
            </div>
            <Button type="button" variant="ghost" size="icon" aria-label="Close assistant" onClick={() => onOpenChange(false)}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div ref={scroller} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
          {messages.length === 0 ? (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Ask about spending, budgets, merchants, or savings.</p>
              {PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  className="block w-full rounded-xl border border-border bg-muted/40 px-3 py-2 text-left text-sm hover:bg-muted"
                  onClick={() => void submit(prompt)}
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
                message.text
              ) : (
                <div className="prose-sm [&_ul]:list-disc [&_ul]:pl-4 [&_strong]:font-semibold">
                  <ReactMarkdown>{message.text}</ReactMarkdown>
                  {message.cards?.map((card) => (
                    <div key={card.title} className="mt-2 rounded-xl border border-border bg-background/70 p-2 text-xs">
                      <p className="mb-1 font-medium">{card.title}</p>
                      <ul className="space-y-1">
                        {card.rows.map((row) => (
                          <li key={row.label} className="flex justify-between gap-2">
                            <span className="truncate text-muted-foreground">{row.label}</span>
                            <span className="tabular font-medium">{format(row.value)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}

          {pending ? (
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
              aria-label="Ask the smart assistant"
            />
            <Button type="submit" disabled={pending || !input.trim()}>
              Send
            </Button>
          </div>
        </form>
      </aside>
    </>
  );
}
