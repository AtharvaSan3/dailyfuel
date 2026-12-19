
import { DECIMAL_PATTERN, parseDecimal } from "@/lib/decimal";
import { Suspense } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import WeightChart from "./weight-chart";

type WeightLog = {
  id: string;
  log_date: string;
  weight_kg: number;
  notes: string | null;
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

function addDays(date: string, days: number) {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const d = new Date(value + "T00:00:00Z");

  return (
    Number.isFinite(d.getTime()) &&
    d.toISOString().slice(0, 10) === value &&
    value <= getToday()
  );
}

function formatDate(date: string) {
  return new Date(date + "T00:00:00Z").toLocaleDateString(
    "en-IN",
    {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }
  );
}

async function saveWeight(formData: FormData) {
  "use server";

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login");

  const weight = parseDecimal(formData.get("weight"));
  const date = String(formData.get("date") ?? "");
  const notes = String(formData.get("notes") ?? "").trim();

  if (
    !Number.isFinite(weight) ||
    weight < 0.01 ||
    weight > 1000 ||
    !validDate(date) ||
    notes.length > 500
  ) {
    redirect("/protected/weight?error=invalid");
  }

  const { error } = await supabase
    .from("weight_logs")
    .upsert(
      {
        user_id: user.id,
        log_date: date,
        weight_kg: weight,
        notes: notes || null,
      },
      {
        onConflict: "user_id,log_date",
      }
    );

  if (error) {
    redirect("/protected/weight?error=save");
  }

  revalidatePath("/protected/weight");
  revalidatePath("/protected");

  redirect("/protected/weight?saved=true");
}

async function deleteWeight(formData: FormData) {
  "use server";

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login");

  if (formData.get("confirm") !== "on") {
    redirect("/protected/weight?error=confirm");
  }

  const id = String(formData.get("id") ?? "");

  const { error } = await supabase
    .from("weight_logs")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    redirect("/protected/weight?error=save");
  }

  revalidatePath("/protected/weight");
  revalidatePath("/protected");

  redirect("/protected/weight");
}

export default function WeightPage({
  searchParams,
}: {
  searchParams: Promise<{
    range?: string;
    error?: string;
    saved?: string;
  }>;
}) {
  return (
    <Suspense fallback={<p className="p-6">Loading weight history...</p>}>
      <WeightContent searchParams={searchParams} />
    </Suspense>
  );
}

async function WeightContent({
  searchParams,
}: {
  searchParams: Promise<{
    range?: string;
    error?: string;
    saved?: string;
  }>;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login");

  const params = await searchParams;
  const today = getToday();

  const range =
    params.range === "90" || params.range === "all"
      ? params.range
      : "30";

  const weights: WeightLog[] = [];
  const pageSize = 500;

  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase
      .from("weight_logs")
      .select("id, log_date, weight_kg, notes")
      .eq("user_id", user.id)
      .lte("log_date", today)
      .order("log_date", { ascending: false })
      .range(offset, offset + pageSize - 1);

    if (error) {
      return <p className="p-6">Unable to load weight history.</p>;
    }

    const batch = data ?? [];
    weights.push(...batch);

    if (batch.length < pageSize) break;
  }

  const latest = weights[0];

  const lastSeven = weights.filter(
    (entry) => entry.log_date >= addDays(today, -6)
  );

  const weeklyAverage = lastSeven.length
    ? lastSeven.reduce(
        (sum, entry) => sum + Number(entry.weight_kg),
        0
      ) / lastSeven.length
    : null;

  const filtered =
    range === "all"
      ? weights
      : weights.filter(
          (entry) =>
            entry.log_date >= addDays(today, -(Number(range) - 1))
        );

  const chartData = [...filtered].reverse().map((entry) => ({
    date: entry.log_date,
    weight: Number(entry.weight_kg),
  }));

  const inputStyle =
    "mt-2 w-full rounded-xl border border-slate-200 bg-white p-3 text-slate-900";

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-4 md:p-8">

      <header>
        <h1 className="text-3xl font-bold">Weight Tracker</h1>
        <p className="mt-2 text-slate-500">
          Record measurements and view your weight history.
        </p>
      </header>

      <div className="grid grid-cols-2 gap-4">

        <section className="rounded-2xl bg-emerald-800 p-5 text-white">
          <p className="text-sm text-emerald-100">
            Latest weight
          </p>

          <h2 className="mt-3 text-3xl font-bold">
            {latest
              ? `${Number(latest.weight_kg).toFixed(1)} kg`
              : "—"}
          </h2>

          <p className="mt-2 text-xs text-emerald-100">
            {latest
              ? formatDate(latest.log_date)
              : "No measurements yet"}
          </p>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">
            7-day average
          </p>

          <h2 className="mt-3 text-3xl font-bold">
            {weeklyAverage === null
              ? "—"
              : `${weeklyAverage.toFixed(1)} kg`}
          </h2>

          <p className="mt-2 text-xs text-slate-500">
            {lastSeven.length} measurements
          </p>
        </section>

      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">

        <h2 className="text-xl font-bold">Log weight</h2>

        {params.saved && (
          <p className="mt-3 text-sm text-emerald-700">
            Measurement saved successfully.
          </p>
        )}

        {params.error && (
          <p className="mt-3 text-sm text-red-600">
            Unable to complete the request. Please try again.
          </p>
        )}

        <form action={saveWeight} className="mt-4 space-y-4">

          <div className="grid grid-cols-2 gap-3">

            <label className="text-sm font-medium">
              Date
              <input
                name="date"
                type="date"
                defaultValue={today}
                max={today}
                required
                className={inputStyle}
              />
            </label>

            <label className="text-sm font-medium">
              Weight (kg)
              <input
                name="weight"
                type="text"
                inputMode="decimal"
                pattern={DECIMAL_PATTERN}
                title="Use a dot or comma as the decimal separator."
                placeholder="Enter weight"
                required
                className={inputStyle}
              />
            </label>

          </div>

          <label className="block text-sm font-medium">
            Notes (optional)
            <input
              name="notes"
              maxLength={500}
              placeholder="e.g. Morning measurement"
              className={inputStyle}
            />
          </label>

          <button className="w-full rounded-xl bg-emerald-800 py-3 font-semibold text-white">
            Save weight
          </button>

          <p className="text-xs text-slate-500">
            Saving another measurement for the same date
            will update the existing measurement.
          </p>

        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">

        <div className="flex flex-wrap items-center justify-between gap-3">

          <h2 className="text-xl font-bold">Weight history</h2>

          <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
            {[
              { value: "30", label: "30 days" },
              { value: "90", label: "90 days" },
              { value: "all", label: "All time" },
            ].map((option) => (
              <Link
                key={option.value}
                href={`/protected/weight?range=${option.value}`}
                className={`rounded-lg px-3 py-2 text-xs font-medium ${
                  range === option.value
                    ? "bg-emerald-800 text-white"
                    : "text-slate-600"
                }`}
              >
                {option.label}
              </Link>
            ))}
          </div>

        </div>

        <div className="mt-6">
          <WeightChart entries={chartData} />
        </div>

      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">

        <h2 className="text-xl font-bold">
          Recent measurements
        </h2>

        {weights.length === 0 && (
          <p className="py-8 text-center text-slate-500">
            No weight records yet.
          </p>
        )}

        <div className="mt-4 divide-y divide-slate-200">

          {weights.slice(0, 30).map((entry) => (
            <article key={entry.id} className="py-4">

              <div className="flex justify-between gap-3">
                <div>
                  <p className="font-medium">
                    {formatDate(entry.log_date)}
                  </p>

                  <p className="text-sm text-slate-500">
                    {entry.notes}
                  </p>
                </div>

                <p className="font-bold text-emerald-700">
                  {Number(entry.weight_kg).toFixed(2)} kg
                </p>
              </div>

              <details className="mt-3">
                <summary className="cursor-pointer text-sm text-emerald-700">
                  Edit measurement
                </summary>

                <form action={saveWeight} className="mt-3 space-y-3">
                  <input
                    type="hidden"
                    name="date"
                    value={entry.log_date}
                  />

                  <label className="block text-sm">
                    Weight (kg)
                    <input
                      name="weight"
                      type="text"
                      inputMode="decimal"
                      pattern={DECIMAL_PATTERN}
                      title="Use a dot or comma as the decimal separator."
                      defaultValue={entry.weight_kg}
                      required
                      className={inputStyle}
                    />
                  </label>

                  <label className="block text-sm">
                    Notes
                    <input
                      name="notes"
                      maxLength={500}
                      defaultValue={entry.notes ?? ""}
                      className={inputStyle}
                    />
                  </label>

                  <button className="rounded-lg bg-emerald-800 px-4 py-2 text-white">
                    Save changes
                  </button>
                </form>
              </details>

              <details className="mt-3">
                <summary className="cursor-pointer text-sm text-red-600">
                  Delete measurement
                </summary>

                <form action={deleteWeight} className="mt-3 space-y-3">

                  <input
                    type="hidden"
                    name="id"
                    value={entry.id}
                  />

                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      name="confirm"
                      required
                    />
                    Confirm deletion
                  </label>

                  <button className="rounded-lg bg-red-600 px-4 py-2 text-white">
                    Delete
                  </button>

                </form>
              </details>

            </article>
          ))}

        </div>

      </section>

    </main>
  );
}
