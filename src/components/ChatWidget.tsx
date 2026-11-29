"use client";

import React, { useEffect, useRef, useState } from "react";
import { MessageCircle, X, Send, Tv } from "lucide-react";

type Msg = { role: "user" | "assistant"; content: string };

const GREETING: Msg = {
  role: "assistant",
  content:
    "You're tuned in to TV Terrarium support! Ask me about assembly, planting, care or orders.",
};

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([GREETING]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, open]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || loading) return;

    const next: Msg[] = [...messages, { role: "user", content: text }];
    setMessages(next);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        // The greeting is UI-only; the API drops leading assistant turns.
        body: JSON.stringify({ messages: next }),
      });
      const data = await res.json();
      setMessages([
        ...next,
        { role: "assistant", content: data.reply ?? data.error ?? "Something went wrong." },
      ]);
    } catch {
      setMessages([
        ...next,
        { role: "assistant", content: "Lost the signal. Please try again in a moment." },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {!open && (
        <button
          onClick={() => setOpen(true)}
          aria-label="Open support chat"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-full bg-emerald-500 text-black font-bold text-sm shadow-[0_0_25px_rgba(34,197,94,0.45)] hover:bg-emerald-400 transition-colors cursor-pointer"
        >
          <MessageCircle className="w-5 h-5" />
          <span>Need help?</span>
        </button>
      )}

      {open && (
        <div className="fixed bottom-5 right-5 z-50 w-[calc(100vw-2.5rem)] max-w-sm h-[32rem] max-h-[calc(100vh-2.5rem)] flex flex-col rounded-3xl border-2 border-emerald-500/40 bg-[#0f140f] shadow-[0_0_60px_rgba(0,0,0,0.9),0_0_30px_rgba(34,197,94,0.2)] overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-stone-800 bg-[#121812]">
            <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-emerald-400">
              <Tv className="w-4 h-4" />
              <span>Support Channel</span>
            </div>
            <button
              onClick={() => setOpen(false)}
              aria-label="Close support chat"
              className="p-1.5 rounded-full text-stone-400 hover:text-white hover:bg-stone-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 text-sm">
            {messages.map((m, i) => (
              <div key={i} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
                <div
                  className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl whitespace-pre-wrap leading-relaxed ${
                    m.role === "user"
                      ? "bg-emerald-500 text-black rounded-br-sm"
                      : "bg-[#182018] text-stone-200 border border-stone-800 rounded-bl-sm"
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="px-3.5 py-2.5 rounded-2xl bg-[#182018] border border-stone-800 text-stone-400 font-mono text-xs animate-pulse">
                  Adjusting the rabbit ears…
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form onSubmit={send} className="p-3 border-t border-stone-800 flex gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={1000}
              placeholder="Type your question…"
              className="flex-1 bg-[#182018] border border-stone-700 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-emerald-400"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send"
              className="px-3 rounded-xl bg-emerald-500 text-black disabled:opacity-40 hover:bg-emerald-400 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
