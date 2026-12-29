
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { saveImportedFoods } from "./actions";
import ImportForm from "./import-form";
import RecommendedPrompt from "./recommended-prompt";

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

export default function ImportPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-6">Loading import...</p>}>
      <ImportContent searchParams={searchParams} />
    </Suspense>
  );
}

async function ImportContent({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login");

  const params = await searchParams;

  return (
    <main className="mx-auto max-w-3xl space-y-6 p-4 md:p-8">

      <header>
        <h1 className="text-3xl font-bold">
          Paste to Log
        </h1>

        <p className="mt-2 text-slate-500">
          Import several foods from ChatGPT in one go.
        </p>
      </header>

      <RecommendedPrompt />

      {params.error && (
        <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
          Unable to save your entries. Please paste your
          food details again and check the values.
        </p>
      )}

      <ImportForm
        today={getToday()}
        saveAction={saveImportedFoods}
      />

    </main>
  );
}
