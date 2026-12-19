
import { DECIMAL_PATTERN, parseDecimal } from "@/lib/decimal";
import { Suspense } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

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

async function saveFood(formData: FormData) {
  "use server";

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const name = String(formData.get("name") ?? "").trim();
  const caloriesRaw = String(formData.get("calories") ?? "");
  const calories = parseDecimal(caloriesRaw);
  const logDate = String(formData.get("date") ?? "");
  const mealType = String(formData.get("meal_type") ?? "other");

  const dateValue = new Date(logDate + "T00:00:00Z");

  if (
    !name ||
    name.length > 200 ||
    !caloriesRaw.trim() ||
    !Number.isFinite(calories) ||
    calories < 0 ||
    !/^\d{4}-\d{2}-\d{2}$/.test(logDate) ||
    !Number.isFinite(dateValue.getTime()) ||
    dateValue.toISOString().slice(0, 10) !== logDate ||
    logDate > getToday() ||
    !["breakfast", "lunch", "dinner", "snack", "other"].includes(mealType)
  ) {
    redirect("/protected/log?error=invalid");
  }

  function optionalNumber(key: string) {
    const value = String(formData.get(key) ?? "").trim();

    if (!value) return null;

    return parseDecimal(value);
  }

  const protein = optionalNumber("protein");
  const carbs = optionalNumber("carbs");
  const fat = optionalNumber("fat");

  const invalidMacros = [protein, carbs, fat].some(
    (value) =>
      value !== null &&
      (!Number.isFinite(value) || value < 0)
  );

  if (invalidMacros) {
    redirect("/protected/log?error=invalid");
  }

  const { error } = await supabase
    .from("food_logs")
    .insert({
      user_id: user.id,
      name,
      log_date: logDate,
      meal_type: mealType,
      calories,
      protein,
      carbs,
      fat,
      quantity: 1,
      unit: "serving",
      entry_type: "custom",
    });

  if (error) {
    redirect("/protected/log?error=save");
  }

  revalidatePath("/protected");
  redirect("/protected");
}

export default function LogPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-6">Loading...</p>}>
      <LogForm searchParams={searchParams} />
    </Suspense>
  );
}

async function LogForm({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const params = await searchParams;
  const today = getToday();

  const inputStyle =
    "mt-2 w-full rounded-xl border border-slate-200 bg-white p-3 text-slate-900 outline-none focus:border-emerald-600";

  return (
    <main className="mx-auto max-w-2xl p-4 md:p-8">

      <Link
        href="/protected"
        className="text-sm font-medium text-emerald-700"
      >
        ← Back to dashboard
      </Link>

      <h1 className="mt-5 text-3xl font-bold">
        Log food
      </h1>

      <p className="mt-2 text-slate-500">
        Add a food or enter its macros directly.
      </p>

      <form
        action={saveFood}
        className="mt-6 space-y-5 rounded-2xl border border-slate-200 bg-white p-5 md:p-7"
      >

        {params.error && (
          <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
            {params.error === "invalid"
              ? "Please check your food details and try again."
              : "Your food could not be saved. Please try again."}
          </p>
        )}

        <label className="block text-sm font-medium">
          Food name

          <input
            name="name"
            placeholder="e.g. Chicken rice bowl"
            maxLength={200}
            required
            className={inputStyle}
          />
        </label>

        <div className="grid grid-cols-2 gap-3">

          <label className="block text-sm font-medium">
            Date

            <input
              type="date"
              name="date"
              defaultValue={today}
              max={today}
              required
              className={inputStyle}
            />
          </label>

          <label className="block text-sm font-medium">
            Meal

            <select
              name="meal_type"
              defaultValue="other"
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

        <label className="block text-sm font-medium">
          Calories (kcal)

          <input
            type="text"
            inputMode="decimal"
            pattern={DECIMAL_PATTERN}
            title="Use a dot or comma as the decimal separator."
            name="calories"
            placeholder="Enter calories"
            required
            className={inputStyle}
          />
        </label>

        <div className="grid grid-cols-3 gap-3">

          {[
            ["Protein", "protein"],
            ["Carbs", "carbs"],
            ["Fat", "fat"],
          ].map(([label, name]) => (
            <label
              key={name}
              className="block text-sm font-medium"
            >
              {label} (g)

              <input
                type="text"
                inputMode="decimal"
                pattern={DECIMAL_PATTERN}
                title="Use a dot or comma as the decimal separator."
                name={name}
                placeholder="Optional"
                className={inputStyle}
              />
            </label>
          ))}

        </div>

        <button
          type="submit"
          className="w-full rounded-xl bg-emerald-800 py-4 font-semibold text-white hover:bg-emerald-700"
        >
          Save food entry
        </button>

      </form>

    </main>
  );
}
