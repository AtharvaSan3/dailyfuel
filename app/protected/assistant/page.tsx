import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAssistantAccess } from "@/lib/assistant-config";
import { saveImportedFoods } from "../import/actions";
import AssistantChat from "./assistant-chat";

function getToday() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  return ["year", "month", "day"]
    .map((type) => parts.find((p) => p.type === type)?.value)
    .join("-");
}

async function AssistantContent() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");

  const access = getAssistantAccess(user.id);

  return (
    <main className="mx-auto max-w-3xl space-y-6 p-4 md:p-8">
      <header>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-3xl font-bold tracking-tight">AI Assistant</h1>
          <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800">Beta</span>
        </div>
        <p className="mt-2 text-sm text-slate-600">Estimate food nutrition, refine portions, and review entries before logging.</p>
      </header>

      {access === "ready" ? (
        <AssistantChat today={getToday()} saveAction={saveImportedFoods} />
      ) : (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 md:p-7">
          <h2 className="text-lg font-semibold">AI Assistant is not available yet</h2>
          <p className="mt-2 text-sm text-slate-600">
            {access === "not-configured"
              ? "The Gemini connection is awaiting configuration."
              : "This feature is currently limited to approved adult beta testers."}
            {" "}Your other DailyFuel features still work as usual.
          </p>
        </section>
      )}
    </main>
  );
}

export default function AssistantPage() {
  return (
    <Suspense fallback={<p className="p-6">Loading assistant...</p>}>
      <AssistantContent />
    </Suspense>
  );
}
