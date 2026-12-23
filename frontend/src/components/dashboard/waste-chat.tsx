"use client";

import { useEffect, useRef, useState } from "react";
import { MessageCircle, SendHorizonal } from "lucide-react";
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
    <SheetTrigger render={<Button size="lg" className="fixed right-3 bottom-3 z-40 min-h-12 rounded-full px-4 shadow-[0_10px_28px_rgba(21,128,61,0.28)] sm:right-5 sm:bottom-5" />}>
      <MessageCircle aria-hidden="true" /><span className="sr-only sm:not-sr-only">Waste assistant</span>
    </SheetTrigger>
    <SheetContent className="border-l border-border/80 bg-white data-[side=right]:w-full data-[side=right]:sm:max-w-md">
      <SheetHeader className="border-b border-border/70 pr-12">
        <SheetTitle className="font-heading text-xl text-heading">Waste assistant</SheetTitle>
        <SheetDescription className="text-sm leading-6">Ask about sorting, pickups, and payments. Avoid sharing personal details in your question.</SheetDescription>
      </SheetHeader>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {turns.length === 0 && <div className="space-y-3">
          <p className="text-sm text-muted-foreground">Try a quick question:</p>
          <div className="flex flex-wrap gap-2">{suggestions.map(s =>
            <Button variant="outline" key={s} className="h-auto rounded-full px-3 py-2 text-left text-xs whitespace-normal" onClick={() => ask(s)}>{s}</Button>)}</div>
        </div>}
        <div role="log" aria-label="Conversation" aria-live="polite" className="space-y-3">{turns.map(turn =>
          <div key={turn.id} className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-6 break-words whitespace-pre-wrap shadow-sm ${turn.role === "user" ? "ml-auto bg-primary text-primary-foreground" : "bg-muted/60 text-foreground ring-1 ring-border/60"}`}>
            <span className="sr-only">{turn.role === "user" ? "You" : "Waste assistant"}: </span>{turn.text}
          </div>)}</div>
        {pending && <p role="status" className="inline-flex items-center gap-2 rounded-full bg-muted px-3 py-2 text-sm text-muted-foreground"><span className="size-2 animate-pulse rounded-full bg-primary" aria-hidden="true" />Assistant is typing...</p>}
        {error && <div className="space-y-3 rounded-xl border border-destructive/20 bg-destructive/[0.04] p-3"><p role="alert" className="text-sm text-destructive">{error}</p>
          <Button variant="outline" size="sm" className="rounded-lg" onClick={() => ask(turns.at(-1)?.text ?? "", true)}>Retry message</Button></div>}
        <div ref={bottom} />
      </div>
      <form className="flex gap-2 border-t border-border/70 bg-white p-4" onSubmit={event => { event.preventDefault(); void ask(draft); }}>
        <Input aria-label="Your waste question" placeholder="Ask a waste question" maxLength={800}
          value={draft} onChange={event => setDraft(event.target.value)} className="h-11 rounded-xl" />
        <Button type="submit" disabled={pending || !draft.trim()} className="h-11 rounded-xl px-4">
          <SendHorizonal aria-hidden="true" className="size-4" />
          <span className="sr-only sm:not-sr-only">Send</span>
        </Button>
      </form>
    </SheetContent>
  </Sheet>;
}
