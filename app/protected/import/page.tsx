
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import ImportForm from "./import-form";
import RecommendedPrompt from "./recommended-prompt";

type Entry = {
  name: string;
  calories: number;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
};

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

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const date = new Date(value + "T00:00:00Z");

  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value &&
    value <= getToday()
  );
}

function isNonnegativeNumber(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0
  );
}

function isEntry(value: unknown): value is Entry {
  if (!value || typeof value !== "object") return false;

  const entry = value as Record<string, unknown>;

  return (
    typeof entry.name === "string" &&
    entry.name.trim().length > 0 &&
    entry.name.length <= 200 &&
    isNonnegativeNumber(entry.calories) &&
    [entry.protein, entry.carbs, entry.fat].every(
      (macro) =>
        macro === null || isNonnegativeNumber(macro)
    )
  );
}

async function saveImportedFoods(formData: FormData) {
  "use server";

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login");

  const raw = String(formData.get("entries") ?? "");
  const date = String(formData.get("date") ?? "");
  const meal = String(
    formData.get("meal_type") ?? "other"
  );

  if (
    raw.length > 100000 ||
    !validDate(date) ||
    !["breakfast", "lunch", "dinner", "snack", "other"].includes(meal)
  ) {
    redirect("/protected/import?error=invalid");
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(raw);
  } catch {
    redirect("/protected/import?error=invalid");
  }

  if (
    !Array.isArray(parsed) ||
    parsed.length === 0 ||
    parsed.length > 100 ||
    !parsed.every(isEntry)
  ) {
    redirect("/protected/import?error=invalid");
  }

  const rows = (parsed as Entry[]).map((entry) => ({
    user_id: user.id,
    name: entry.name.trim(),
    log_date: date,
    meal_type: meal,
    calories: entry.calories,
    protein: entry.protein,
    carbs: entry.carbs,
    fat: entry.fat,
    quantity: 1,
    unit: "serving",
    entry_type: "custom",
  }));

  const { error } = await supabase
    .from("food_logs")
    .insert(rows);

  if (error) {
    redirect("/protected/import?error=save");
  }

  revalidatePath("/protected", "layout");

  if (date === getToday()) {
    redirect("/protected");
  }

  redirect(`/protected/history?date=${date}`);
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
