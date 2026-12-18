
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

function addDays(date: string, days: number) {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function getMonday(date: string) {
  const d = new Date(date + "T00:00:00Z");

  return addDays(date, -((d.getUTCDay() + 6) % 7));
}

function validWeek(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;

  const d = new Date(date + "T00:00:00Z");

  return (
    Number.isFinite(d.getTime()) &&
    d.toISOString().slice(0, 10) === date &&
    d.getUTCDay() === 1
  );
}

function formatDate(date: string) {
  return new Date(date + "T00:00:00Z").toLocaleDateString(
    "en-IN",
    {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }
  );
}

function number(value: number) {
  return Math.round(value).toLocaleString("en-IN");
}

async function saveReference(formData: FormData) {
  "use server";

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login");

  const daily = Number(formData.get("daily_reference"));

  if (
    !Number.isSafeInteger(daily) ||
    daily <= 0 ||
    daily > 100000
  ) {
    redirect("/protected/weekly?error=invalid");
  }

  const currentWeek = getMonday(getToday());

  const { data: existing, error: lookupError } = await supabase
    .from("weekly_budgets")
    .select("*")
    .eq("user_id", user.id)
    .lte("week_start", currentWeek)
    .order("week_start", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (lookupError) {
    redirect("/protected/weekly?error=save");
  }

  const effectiveWeek = existing
    ? addDays(currentWeek, 7)
    : currentWeek;

  const { error } = await supabase
    .from("weekly_budgets")
    .upsert(
      {
        user_id: user.id,
        week_start: effectiveWeek,
        daily_target: daily,
      },
      {
        onConflict: "user_id,week_start",
      }
    );

  if (error) {
    redirect("/protected/weekly?error=save");
  }

  revalidatePath("/protected/weekly");
  redirect("/protected/weekly?saved=true");
}

export default function WeeklyPage({
  searchParams,
}: {
  searchParams: Promise<{
    week?: string;
    error?: string;
    saved?: string;
  }>;
}) {
  return (
    <Suspense fallback={<p className="p-6">Loading weekly data...</p>}>
      <WeeklyContent searchParams={searchParams} />
    </Suspense>
  );
}

async function WeeklyContent({
  searchParams,
}: {
  searchParams: Promise<{
    week?: string;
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
  const currentWeek = getMonday(today);

  const weekStart =
    params.week &&
    validWeek(params.week) &&
    params.week <= currentWeek
      ? params.week
      : currentWeek;

  const weekEnd = addDays(weekStart, 6);
  const previousWeek = addDays(weekStart, -7);
  const nextWeek = addDays(weekStart, 7);

  const isCurrent = weekStart === currentWeek;

  const [logsResult, budgetResult, scheduledResult] =
    await Promise.all([
      supabase
        .from("food_logs")
        .select("log_date, calories")
        .eq("user_id", user.id)
        .gte("log_date", weekStart)
        .lte("log_date", weekEnd),

      supabase
        .from("weekly_budgets")
        .select("*")
        .eq("user_id", user.id)
        .lte("week_start", weekStart)
        .order("week_start", { ascending: false })
        .limit(1)
        .maybeSingle(),

      supabase
        .from("weekly_budgets")
        .select("*")
        .eq("user_id", user.id)
        .eq("week_start", addDays(currentWeek, 7))
        .maybeSingle(),
    ]);

  if (
    logsResult.error ||
    budgetResult.error ||
    scheduledResult.error
  ) {
    return <p className="p-6">Unable to load weekly data.</p>;
  }

  const logs = logsResult.data ?? [];
  const budget = budgetResult.data;
  const scheduled = scheduledResult.data;

  const weeklyCalories = logs.reduce(
    (sum, log) => sum + Number(log.calories),
    0
  );

  const loggedDays = new Set(
    logs.map((log) => log.log_date)
  ).size;

  const weeklyReference = budget
    ? Number(budget.weekly_target)
    : null;

  const average = loggedDays
    ? weeklyCalories / loggedDays
    : null;

  const difference =
    weeklyReference === null
      ? null
      : weeklyReference - weeklyCalories;

  const dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  const dailyData = dayNames.map((name, i) => {
    const date = addDays(weekStart, i);

    const dayLogs = logs.filter(
      (log) => log.log_date === date
    );

    return {
      name,
      date,
      logged: dayLogs.length > 0,
      calories: dayLogs.reduce(
        (sum, log) => sum + Number(log.calories),
        0
      ),
    };
  });

  const chartMax = Math.max(
    1,
    ...dailyData.map((day) => day.calories)
  );

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-4 md:p-8">

      <header>
        <h1 className="text-3xl font-bold">
          Weekly calorie bank
        </h1>

        <p className="mt-2 text-slate-500">
          Review your weekly logged intake.
        </p>
      </header>

      <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-4">

        <Link
          href={`/protected/weekly?week=${previousWeek}`}
          className="rounded-lg border border-slate-200 px-3 py-2"
        >
          ←
        </Link>

        <div className="text-center">
          <p className="font-semibold">
            {formatDate(weekStart)} – {formatDate(weekEnd)}
          </p>

          <p className="text-sm text-slate-500">
            {isCurrent ? "Current week" : "Previous week"}
          </p>
        </div>

        {isCurrent ? (
          <span className="px-3 py-2 text-slate-300">→</span>
        ) : (
          <Link
            href={`/protected/weekly?week=${nextWeek}`}
            className="rounded-lg border border-slate-200 px-3 py-2"
          >
            →
          </Link>
        )}

      </div>

      <div className="grid grid-cols-2 gap-3">

        <section className="rounded-2xl bg-emerald-800 p-5 text-white">
          <p className="text-sm text-emerald-100">
            Weekly calories logged
          </p>

          <h2 className="mt-3 text-3xl font-bold">
            {number(weeklyCalories)}
          </h2>

          <p className="text-sm">kcal</p>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">
            Weekly reference
          </p>

          <h2 className="mt-3 text-3xl font-bold">
            {weeklyReference === null
              ? "—"
              : number(weeklyReference)}
          </h2>

          <p className="text-sm text-slate-500">kcal</p>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">
            Average per logged day
          </p>

          <h2 className="mt-3 text-2xl font-bold">
            {average === null ? "—" : `${number(average)} kcal`}
          </h2>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">
            Days logged
          </p>

          <h2 className="mt-3 text-2xl font-bold">
            {loggedDays} / 7
          </h2>
        </section>

      </div>

      {difference !== null && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5">

          <h2 className="font-semibold">
            Comparison with weekly reference
          </h2>

          <p className="mt-2 text-2xl font-bold">
            {number(Math.abs(difference))} kcal
            <span className="ml-2 text-sm font-normal text-slate-500">
              {difference === 0
                ? "equal to reference"
                : difference > 0
                ? "below reference"
                : "above reference"}
            </span>
          </p>

          <p className="mt-3 text-xs text-slate-500">
            Based on logged entries only. This does not
            recommend compensating for meals on other days.
          </p>
        </section>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5">

        <h2 className="text-xl font-bold">Daily calories</h2>

        <div className="mt-6 grid grid-cols-7 gap-2">

          {dailyData.map((day) => (
            <div key={day.date} className="min-w-0 text-center">

              <div className="flex h-44 items-end justify-center">

                {day.logged ? (
                  <div className="flex h-full w-full flex-col items-center justify-end">
                    <p className="mb-1 text-xs font-medium">
                      {number(day.calories)}
                    </p>

                    <div
                      className="w-full max-w-12 rounded-t-lg bg-emerald-700"
                      style={{
                        height: `${Math.max(
                          2,
                          (day.calories / chartMax) * 80
                        )}%`,
                      }}
                    />
                  </div>
                ) : (
                  <div className="mb-1 text-xs text-slate-400">
                    —
                  </div>
                )}

              </div>

              <p className="mt-2 text-xs font-medium md:text-sm">
                {day.name}
              </p>

              <p className="mt-1 text-[10px] text-slate-500">
                {day.logged ? "Logged" : "No data"}
              </p>

            </div>
          ))}

        </div>

      </section>

      {isCurrent && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5">

          <h2 className="text-xl font-bold">
            Weekly reference settings
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            Set a daily reference for informational comparison.
            Your weekly reference is seven times this amount.
          </p>

          {scheduled && (
            <p className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
              New reference of {scheduled.daily_target} kcal/day
              scheduled for {formatDate(scheduled.week_start)}.
            </p>
          )}

          {params.saved && (
            <p className="mt-3 text-sm text-emerald-700">
              Reference saved successfully.
            </p>
          )}

          {params.error && (
            <p className="mt-3 text-sm text-red-600">
              Unable to save reference. Please try again.
            </p>
          )}

          <form action={saveReference} className="mt-5 space-y-4">

            <label className="block text-sm font-medium">
              Daily reference (kcal)

              <input
                name="daily_reference"
                type="number"
                min="1"
                step="1"
                required
                defaultValue={
                  scheduled?.daily_target ??
                  budget?.daily_target ??
                  ""
                }
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white p-3 text-slate-900"
              />
            </label>

            <button className="w-full rounded-xl bg-emerald-800 py-3 font-medium text-white">
              {budget ? "Save for next week" : "Set weekly reference"}
            </button>

          </form>

          <p className="mt-4 text-xs text-slate-500">
            Weeks run Monday to Sunday. Previous weekly
            differences never carry forward.
          </p>
        </section>
      )}

    </main>
  );
}
