"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Sparkles, Send, RotateCcw, ClipboardCheck } from "lucide-react";
import {
  formatFoodEntries,
  hasSensitiveDetails,
  MAX_HISTORY_TURNS,
  MAX_PROMPT_LENGTH,
  type ChatTurn,
  type FoodEstimate,
} from "@/lib/assistant";
import ImportForm from "../import/import-form";
import { askAssistant } from "./actions";

type Message = ChatTurn & { entries?: FoodEstimate[] };
type Review = { id: number; raw: string };

const examples = [
  "Estimate 2 rotis and 150 g paneer bhurji.",
  "Estimate one medium chicken shawarma.",
  "What is the difference between raw and cooked food weight?",
];

export default function AssistantChat({
  today,
  saveAction,
}: {
  today: string;
  saveAction: (formData: FormData) => Promise<void>;
}) {
  const [consented, setConsented] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [review, setReview] = useState<Review | null>(null);
  const busy = useRef(false);
  const transcript = useRef<HTMLDivElement>(null);
  const reviewContainer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight;
  }, [messages, pending]);

  useEffect(() => {
    if (review) reviewContainer.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [review]);

  function reset() {
    setMessages([]);
    setDraft("");
    setError("");
    setReview(null);
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!consented || !text || busy.current) return;
    if (hasSensitiveDetails(text)) {
      setError("Please remove personal information. Describe only the food and its portion.");
      return;
    }

    const next: Message[] = [...messages, { role: "user", text }];
    let history: ChatTurn[] = next.slice(-MAX_HISTORY_TURNS).map((message) => ({
      role: message.role,
      text: message.entries?.length
        ? message.text + "\n" + formatFoodEntries(message.entries)
        : message.text,
    }));
    while (history.length > 1 && history.reduce((sum, turn) => sum + turn.text.length, 0) > 14500) {
      history = history.slice(2);
    }

    busy.current = true;
    setPending(true);
    setError("");
    setDraft("");
    setMessages(next);
    try {
      const result = await askAssistant({ consented, messages: history });
      if (!result.ok) {
        setMessages(messages);
        setDraft(text);
        setError(result.error);
        return;
      }
      setMessages([...next, { role: "model", text: result.data.reply, entries: result.data.entries }]);
    } catch {
      setMessages(messages);
      setDraft(text);
      setError("The assistant could not respond. Please try again.");
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  if (!consented) return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 md:p-7">
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-emerald-50 p-3 text-emerald-800"><Sparkles size={22} aria-hidden="true" /></div>
        <h2 className="text-xl font-bold">Before using Gemini</h2>
      </div>
      <p className="text-sm leading-relaxed text-slate-600">
        Your chat text is sent to Google Gemini. On its free tier, prompts and responses may be used to improve Google products and reviewed by people. Do not enter private information, medical details or personal logs. DailyFuel never automatically sends your account data or recorded nutrition history.
      </p>
      <p className="text-sm leading-relaxed text-slate-600">
        Estimates are not verified nutrition-label data or medical advice. Review the values before saving. This chat is not saved by DailyFuel when you leave the page.
      </p>
      <a className="inline-block text-sm font-semibold text-emerald-800 underline" href="https://ai.google.dev/gemini-api/terms" target="_blank" rel="noreferrer">Google Gemini terms</a>
      <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
        <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-emerald-800" checked={false} onChange={(event) => { if (event.target.checked) setConsented(true); }} />
        I am 18 or older, understand this external AI connection, and will submit only non-sensitive food descriptions.
      </label>
    </section>
  );

  return (
    <div className="space-y-5">
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-4 md:px-6">
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-emerald-50 p-2.5 text-emerald-800"><Sparkles size={20} aria-hidden="true" /></span>
            <div>
              <h2 className="font-bold">DailyFuel AI</h2>
              <p className="text-xs text-slate-500">Gemini · Food estimates</p>
            </div>
          </div>
          <button type="button" onClick={reset} disabled={pending || (!messages.length && !draft && !review)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40">
            <RotateCcw size={15} aria-hidden="true" /> New chat
          </button>
        </div>

        <div ref={transcript} role="log" aria-live="polite" aria-label="Chat messages" className="max-h-[48dvh] min-h-[240px] space-y-4 overflow-y-auto p-4 md:p-6">
          {messages.length === 0 && (
            <div className="space-y-4 py-3">
              <div>
                <h3 className="font-semibold text-slate-900">What food would you like to estimate?</h3>
                <p className="mt-1 text-sm text-slate-500">Include quantities or serving sizes for more useful estimates.</p>
              </div>
              <div className="grid gap-2">
                {examples.map((example) => (
                  <button type="button" key={example} onClick={() => setDraft(example)} className="rounded-xl border border-slate-200 p-3 text-left text-sm text-slate-700 hover:border-emerald-300 hover:bg-emerald-50">
                    {example}
                  </button>
                ))}
              </div>
            </div>
          )}
          {messages.map((message, index) => (
            <div key={index} className={message.role === "user" ? "ml-auto max-w-[90%] rounded-2xl rounded-br-md bg-emerald-800 px-4 py-3 text-white" : "mr-auto max-w-full rounded-2xl rounded-bl-md bg-slate-50 px-4 py-3 md:max-w-[92%]"}>
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{message.text}</p>
              {!!message.entries?.length && (
                <div className="mt-3 space-y-3">
                  <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white px-3">
                    {message.entries.map((entry, i) => (
                      <div key={i} className="py-3">
                        <div className="flex flex-wrap justify-between gap-1">
                          <p className="max-w-full break-words text-sm font-semibold">{entry.name}</p>
                          <p className="text-sm font-bold text-emerald-800">{entry.calories} kcal</p>
                        </div>
                        <p className="mt-1 text-xs text-slate-600">P: {entry.protein ?? "—"} g · C: {entry.carbs ?? "—"} g · F: {entry.fat ?? "—"} g</p>
                      </div>
                    ))}
                  </div>
                  <button type="button" onClick={() => setReview({ id: index, raw: formatFoodEntries(message.entries ?? []) })} className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-3 py-3 text-sm font-semibold text-white hover:bg-emerald-700">
                    <ClipboardCheck size={17} aria-hidden="true" /> Review and log
                  </button>
                </div>
              )}
            </div>
          ))}
          {pending && <p role="status" className="text-sm font-medium text-emerald-800">Preparing an estimate…</p>}
        </div>

        <form onSubmit={send} className="space-y-3 border-t border-slate-200 p-4 md:p-6">
          {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <label htmlFor="food-prompt" className="sr-only">Food description</label>
          <textarea id="food-prompt" rows={3} value={draft} maxLength={MAX_PROMPT_LENGTH} disabled={pending} onChange={(event) => setDraft(event.target.value)} placeholder="Describe the food and portion…" className="block w-full resize-y rounded-xl border border-slate-200 bg-white p-3 text-base leading-relaxed outline-none focus:border-emerald-700 focus:ring-1 focus:ring-emerald-700 disabled:bg-slate-50" />
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-slate-500">No personal or medical details. {draft.length}/{MAX_PROMPT_LENGTH}</p>
            <button type="submit" disabled={pending || !draft.trim()} className="flex shrink-0 items-center gap-2 rounded-xl bg-emerald-800 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
              <Send size={16} aria-hidden="true" /> {pending ? "Sending…" : "Send"}
            </button>
          </div>
        </form>
      </section>
      <p className="text-xs text-slate-500">AI estimates can be inaccurate. Chat is temporary; only entries you explicitly save are added to your DailyFuel history.</p>
      {review && (
        <section ref={reviewContainer} className="scroll-mt-20 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-bold">Review estimated foods</h2>
            <button type="button" onClick={() => setReview(null)} className="rounded-lg p-2 text-sm font-medium text-slate-600 hover:bg-white">Close</button>
          </div>
          <p className="text-sm text-slate-600">Edit the estimates if necessary, then preview, choose the date and meal, and save.</p>
          <ImportForm key={review.id} today={today} saveAction={saveAction} initialRaw={review.raw} />
        </section>
      )}
    </div>
  );
}
