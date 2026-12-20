"use client";

import { useEffect, useRef, useState } from "react";
import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { apiFetch } from "@/lib/api-client";

type Turn = { role: "user" | "assistant"; text: string; id: number };
const suggestions = ["Which items can I send?", "How do I prepare glass?", "How does pickup work?"];

export function WasteChat() {
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const busy = useRef(false);
  const nextId = useRef(0);
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && (turns.length || pending || error)) bottom.current?.scrollIntoView({ block: "nearest" });
  }, [turns, pending, error, open]);

  async function ask(question: string, retry = false) {
    const message = question.trim();
    if (busy.current || !message) return;
    busy.current = true;
    const history = turns.at(-1)?.role === "user" ? turns.slice(0, -1) : turns;
    if (!retry) {
      setTurns([...history.slice(-38), { id: nextId.current++, role: "user", text: message }]);
      setDraft("");
    }
    setPending(true);
    setError("");
    try {
      const response = await apiFetch("/api/ai/chat", {
        method: "POST",
        body: JSON.stringify({ message, history: history.slice(-6).map(({ role, text }) => ({ role, text })) }),
      });
      const data = await response.json();
      if (!response.ok || typeof data.reply !== "string") throw new Error(data.error?.message || "Chat is unavailable.");
      const reply: Turn = { id: nextId.current++, role: "assistant", text: data.reply };
      setTurns(previous => [...previous, reply]);
    } catch (cause) {
      setError(cause instanceof TypeError || cause instanceof SyntaxError ? "Could not reach the assistant. Please try again." :
        cause instanceof Error ? cause.message : "Chat is unavailable.");
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return <Sheet open={open} onOpenChange={setOpen}>
    <SheetTrigger render={<Button size="lg" className="fixed bottom-3 right-3 sm:bottom-5 sm:right-5 z-40 rounded-full shadow-lg" />}>
      <MessageCircle aria-hidden="true" /><span className="sr-only sm:not-sr-only">Waste assistant</span>
    </SheetTrigger>
    <SheetContent className="data-[side=right]:w-full data-[side=right]:sm:max-w-md">
      <SheetHeader className="border-b pr-12">
        <SheetTitle>Waste assistant</SheetTitle>
        <SheetDescription>Ask about sorting, pickups and payments. Gemini helps select guidance. Leave personal details out of your question.</SheetDescription>
      </SheetHeader>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4">
        {turns.length === 0 && <div className="flex flex-wrap gap-2">{suggestions.map(s =>
          <Button variant="outline" key={s} onClick={() => ask(s)}>{s}</Button>)}</div>}
        <div role="log" aria-label="Conversation" className="space-y-3">{turns.map(turn =>
          <div key={turn.id} className={`w-fit max-w-[90%] whitespace-pre-wrap break-words rounded-xl p-3 ${turn.role === "user" ? "ml-auto bg-primary text-primary-foreground" : "bg-muted"}`}>
            <span className="sr-only">{turn.role === "user" ? "You" : "Waste assistant"}: </span>{turn.text}
          </div>)}</div>
        {pending && <p role="status">Assistant is typing…</p>}
        {error && <div className="space-y-2"><p role="alert">{error}</p>
          <Button variant="outline" onClick={() => ask(turns.at(-1)?.text ?? "", true)}>Retry message</Button></div>}
        <div ref={bottom} />
      </div>
      <form className="flex gap-2 border-t p-4" onSubmit={event => { event.preventDefault(); void ask(draft); }}>
        <Input aria-label="Your waste question" placeholder="Ask a waste question" maxLength={800}
          value={draft} onChange={event => setDraft(event.target.value)} />
        <Button type="submit" disabled={pending || !draft.trim()}>Send</Button>
      </form>
    </SheetContent>
  </Sheet>;
}
