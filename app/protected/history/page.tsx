
import { DECIMAL_PATTERN, parseDecimal } from "@/lib/decimal";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

const inputStyle =
  "mt-1 w-full rounded-lg border border-slate-200 bg-white p-3 text-slate-900";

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

async function updateFood(formData: FormData) {
  "use server";

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login");

  const id = String(formData.get("id") ?? "");
  const rawDate = String(formData.get("date") ?? "");
  const date = validDate(rawDate) ? rawDate : getToday();

  const name = String(formData.get("name") ?? "").trim();
  const rawCalories = String(formData.get("calories") ?? "");
  const calories = parseDecimal(rawCalories);

  const meal = String(formData.get("meal_type") ?? "other");

  function optionalNumber(key: string) {
    const value = String(formData.get(key) ?? "").trim();
    return value === "" ? null : parseDecimal(value);
  }

  const protein = optionalNumber("protein");
  const carbs = optionalNumber("carbs");
  const fat = optionalNumber("fat");

  const invalidMacros = [protein, carbs, fat].some(
    (v) => v !== null && (!Number.isFinite(v) || v < 0)
  );

  if (
    !name ||
    name.length > 200 ||
    !rawCalories.trim() ||
    !Number.isFinite(calories) ||
    calories < 0 ||
    invalidMacros ||
    !validDate(rawDate) ||
    !["breakfast", "lunch", "dinner", "snack", "other"].includes(meal)
  ) {
    redirect(`/protected/history?date=${date}&error=invalid`);
  }

  const { error } = await supabase
    .from("food_logs")
    .update({
      name,
      calories,
      protein,
      carbs,
      fat,
      log_date: date,
      meal_type: meal,
    })
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    redirect(`/protected/history?date=${date}&error=save`);
  }

  revalidatePath("/protected");
  revalidatePath("/protected/history");

  redirect(`/protected/history?date=${date}`);
}

async function deleteFood(formData: FormData) {
  "use server";

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login");

  const id = String(formData.get("id") ?? "");
  const rawDate = String(formData.get("date") ?? "");
  const date = validDate(rawDate) ? rawDate : getToday();

  if (formData.get("confirm") !== "on") {
    redirect(`/protected/history?date=${date}&error=confirm`);
  }

  const { error } = await supabase
    .from("food_logs")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    redirect(`/protected/history?date=${date}&error=save`);
  }

  revalidatePath("/protected");
  revalidatePath("/protected/history");

  redirect(`/protected/history?date=${date}`);
}

export default function HistoryPage({
  searchParams,
}: {
  searchParams: Promise<{
    date?: string;
    error?: string;
  }>;
}) {
  return (
    <Suspense fallback={<p className="p-6">Loading history...</p>}>
      <HistoryContent searchParams={searchParams} />
    </Suspense>
  );
}

async function HistoryContent({
  searchParams,
}: {
  searchParams: Promise<{
    date?: string;
    error?: string;
  }>;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login");

  const params = await searchParams;

  const date =
    params.date && validDate(params.date)
      ? params.date
      : getToday();

  const { data, error } = await supabase
    .from("food_logs")
    .select("*")
    .eq("user_id", user.id)
    .eq("log_date", date)
    .order("created_at", { ascending: false });

  const logs = data ?? [];

  const calories = logs.reduce(
    (sum, item) => sum + Number(item.calories),
    0
  );

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-4 md:p-8">

      <header>
        <h1 className="text-3xl font-bold">Food History</h1>
        <p className="mt-2 text-slate-500">
          Review, edit and manage your previous entries.
        </p>
      </header>

      <form
        method="get"
        className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4"
      >
        <label className="min-w-0 flex-1 text-sm font-medium">
          Select date
          <input
            type="date"
            name="date"
            defaultValue={date}
            max={getToday()}
            required
            className={inputStyle}
          />
        </label>

        <button className="rounded-xl bg-emerald-800 px-5 py-3 font-medium text-white">
          View
        </button>
      </form>

      <section className="rounded-2xl bg-emerald-800 p-6 text-white">
        <p className="text-emerald-100">Total calories logged</p>
        <h2 className="mt-2 text-4xl font-bold">
          {Math.round(calories)} kcal
        </h2>
        <p className="mt-2 text-sm">
          {logs.length} food entries
        </p>
      </section>

      {(error || params.error) && (
        <p className="rounded-xl bg-red-50 p-4 text-red-700">
          Unable to complete the request. Please check your inputs and try again.
        </p>
      )}

      {!error && logs.length === 0 && (
        <div className="rounded-2xl bg-white p-10 text-center text-slate-500">
          No food entries for this date.
        </div>
      )}

      {logs.map((log) => (
        <article
          key={log.id}
          className="rounded-2xl border border-slate-200 bg-white p-5"
        >

          <div className="flex justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">{log.name}</h2>
              <p className="text-sm capitalize text-slate-500">
                {log.meal_type}
              </p>
            </div>

            <p className="font-bold text-emerald-700">
              {Number(log.calories)} kcal
            </p>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-3 text-sm">
            <p>Protein: {log.protein ?? "—"} g</p>
            <p>Carbs: {log.carbs ?? "—"} g</p>
            <p>Fat: {log.fat ?? "—"} g</p>
          </div>

          <details className="mt-5 border-t border-slate-200 pt-4">

            <summary className="cursor-pointer font-medium text-emerald-700">
              Edit entry
            </summary>

            <form action={updateFood} className="mt-4 space-y-4">
              <input type="hidden" name="id" value={log.id} />

              <label className="block text-sm">
                Food name
                <input
                  name="name"
                  defaultValue={log.name}
                  maxLength={200}
                  required
                  className={inputStyle}
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm">
                  Date
                  <input
                    type="date"
                    name="date"
                    defaultValue={log.log_date}
                    max={getToday()}
                    required
                    className={inputStyle}
                  />
                </label>

                <label className="block text-sm">
                  Meal
                  <select
                    name="meal_type"
                    defaultValue={log.meal_type}
                    className={inputStyle}
                  >
                    <option value="breakfast">Breakfast</option>
                    <option value="lunch">Lunch</option>
                    <option value="dinner">Dinner</option>
                    <option value="snack">Snack</option>
                    <option value="other">Other</option>
                  </select>
                </label>
              </div>

              <label className="block text-sm">
                Calories
                <input
                  type="text"
                  inputMode="decimal"
                  pattern={DECIMAL_PATTERN}
                  title="Use a dot or comma as the decimal separator."
                  name="calories"
                  defaultValue={log.calories}
                  required
                  className={inputStyle}
                />
              </label>

              <div className="grid grid-cols-3 gap-3">
                {["protein", "carbs", "fat"].map((macro) => (
                  <label key={macro} className="block text-sm capitalize">
                    {macro}
                    <input
                      type="text"
                      inputMode="decimal"
                      pattern={DECIMAL_PATTERN}
                      title="Use a dot or comma as the decimal separator."
                      name={macro}
                      defaultValue={log[macro] ?? ""}
                      className={inputStyle}
                    />
                  </label>
                ))}
              </div>

              <button className="w-full rounded-xl bg-emerald-800 py-3 font-medium text-white">
                Save changes
              </button>

            </form>
          </details>

          <details className="mt-4">
            <summary className="cursor-pointer text-sm font-medium text-red-600">
              Delete entry
            </summary>

            <form action={deleteFood} className="mt-3 space-y-3">
              <input type="hidden" name="id" value={log.id} />
              <input type="hidden" name="date" value={date} />

              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="confirm" required />
                Confirm deletion of this food entry
              </label>

              <button className="rounded-lg bg-red-600 px-4 py-2 text-white">
                Permanently delete
              </button>
            </form>
          </details>

        </article>
      ))}
    </main>
  );
}
