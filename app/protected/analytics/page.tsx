
import { Suspense } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

type FoodLog = {
  id: string;
  log_date: string;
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

function shiftMonth(month: string, amount: number) {
  const date = new Date(month + "-01T00:00:00Z");
  date.setUTCMonth(date.getUTCMonth() + amount);
  return date.toISOString().slice(0, 7);
}

function formatNumber(value: number) {
  return Math.round(value).toLocaleString("en-IN");
}

export default function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-6">Loading analytics...</p>}>
      <AnalyticsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function AnalyticsContent({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login");

  const params = await searchParams;
  const today = getToday();
  const currentMonth = today.slice(0, 7);

  const month =
    params.month &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(params.month) &&
    params.month >= "1900-01" &&
    params.month <= currentMonth
      ? params.month
      : currentMonth;

  const monthStart = month + "-01";
  const nextMonth = shiftMonth(month, 1);
  const previousMonth = shiftMonth(month, -1);

  const daysInMonth = new Date(
    Date.parse(nextMonth + "-01T00:00:00Z") - 86400000
  ).getUTCDate();

  const monthLabel = new Date(
    monthStart + "T00:00:00Z"
  ).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

  const logs: FoodLog[] = [];
  const pageSize = 500;

  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase
      .from("food_logs")
      .select("id, log_date, calories, protein, carbs, fat")
      .eq("user_id", user.id)
      .gte("log_date", monthStart)
      .lt("log_date", nextMonth + "-01")
      .lte("log_date", today)
      .order("log_date", { ascending: true })
      .order("id", { ascending: true })
      .range(offset, offset + pageSize - 1);

    if (error) {
      return <p className="p-6">Unable to load monthly analytics.</p>;
    }

    const batch = data ?? [];
    logs.push(...batch);

    if (batch.length < pageSize) break;
  }

  const byDate = new Map<string, FoodLog[]>();

  for (const log of logs) {
    const items = byDate.get(log.log_date) ?? [];
    items.push(log);
    byDate.set(log.log_date, items);
  }

  const totalCalories = logs.reduce(
    (sum, log) => sum + Number(log.calories),
    0
  );

  const loggedDays = byDate.size;

  const averageCalories = loggedDays
    ? totalCalories / loggedDays
    : null;

  const macroStats = (
    ["protein", "carbs", "fat"] as const
  ).map((key) => {

    const completeDays = [...byDate.values()].filter(
      (entries) =>
        entries.every((entry) => entry[key] !== null)
    );

    const total = completeDays.reduce(
      (sum, entries) =>
        sum +
        entries.reduce(
          (daily, entry) => daily + Number(entry[key]),
          0
        ),
      0
    );

    return {
      name: key,
      days: completeDays.length,
      average: completeDays.length
        ? total / completeDays.length
        : null,
    };
  });

  const dailyData = Array.from(
    { length: daysInMonth },
    (_, i) => {
      const day = i + 1;

      const date =
        month + "-" + String(day).padStart(2, "0");

      const entries = byDate.get(date) ?? [];

      return {
        day,
        date,
        count: entries.length,
        calories: entries.reduce(
          (sum, log) => sum + Number(log.calories),
          0
        ),
      };
    }
  );

  const chartMax = Math.max(
    1,
    ...dailyData.map((day) => day.calories)
  );

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-4 md:p-8">

      <header>
        <h1 className="text-3xl font-bold">
          Monthly Analytics
        </h1>

        <p className="mt-2 text-slate-500">
          Review your nutrition history by month.
        </p>
      </header>

      <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">

        {month > "1900-01" ? (
          <Link
            href={`/protected/analytics?month=${previousMonth}`}
            className="rounded-lg border border-slate-200 px-4 py-2"
          >
            ←
          </Link>
        ) : (
          <span className="px-4 py-2 text-slate-300">←</span>
        )}

        <h2 className="font-bold">{monthLabel}</h2>

        {month === currentMonth ? (
          <span className="px-4 py-2 text-slate-300">→</span>
        ) : (
          <Link
            href={`/protected/analytics?month=${nextMonth}`}
            className="rounded-lg border border-slate-200 px-4 py-2"
          >
            →
          </Link>
        )}

      </div>

      <div className="grid grid-cols-2 gap-3">

        <section className="rounded-2xl bg-emerald-800 p-5 text-white">
          <p className="text-sm text-emerald-100">
            Monthly calories logged
          </p>

          <h2 className="mt-3 text-3xl font-bold">
            {formatNumber(totalCalories)}
          </h2>

          <p className="text-sm">kcal</p>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">
            Average per logged day
          </p>

          <h2 className="mt-3 text-3xl font-bold">
            {averageCalories === null
              ? "—"
              : formatNumber(averageCalories)}
          </h2>

          <p className="text-sm text-slate-500">kcal</p>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">
            Days logged
          </p>

          <h2 className="mt-2 text-2xl font-bold">
            {loggedDays} / {daysInMonth}
          </h2>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">
            Total food entries
          </p>

          <h2 className="mt-2 text-2xl font-bold">
            {logs.length}
          </h2>
        </section>

      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">

        <h2 className="text-xl font-bold">
          Average recorded macros
        </h2>

        <div className="mt-4 grid grid-cols-3 gap-2">

          {macroStats.map((macro) => (
            <div
              key={macro.name}
              className="rounded-xl bg-slate-50 p-3"
            >

              <p className="text-sm capitalize text-slate-500">
                {macro.name}
              </p>

              <p className="mt-2 text-2xl font-bold text-emerald-800">
                {macro.average === null
                  ? "—"
                  : `${formatNumber(macro.average)} g`}
              </p>

              <p className="mt-2 text-xs text-slate-500">
                {macro.days} days with complete recorded values
              </p>

            </div>
          ))}

        </div>

        <p className="mt-4 text-xs text-slate-500">
          Days with missing macro values are excluded
          from the corresponding macro average.
        </p>

      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">

        <h2 className="text-xl font-bold">Daily calorie chart</h2>

        <p className="mt-2 text-sm text-slate-500">
          Select a date to view its food history.
        </p>

        <div className="mt-6 overflow-x-auto">

          <div
            className="grid gap-2"
            style={{
              gridTemplateColumns: `repeat(${daysInMonth}, minmax(28px, 1fr))`,
              minWidth: `${daysInMonth * 36}px`,
            }}
          >

            {dailyData.map((day) => {

              const content = (
                <>
                  <div className="flex h-44 items-end justify-center">

                    {day.count > 0 ? (
                      <div
                        className="w-full rounded-t-md bg-emerald-700"
                        style={{
                          height: `${Math.max(
                            2,
                            (day.calories / chartMax) * 100
                          )}%`,
                        }}
                      />
                    ) : (
                      <span className="text-slate-300">—</span>
                    )}

                  </div>

                  <p className="mt-2 text-center text-xs text-slate-600">
                    {day.day}
                  </p>
                </>
              );

              return day.date <= today ? (
                <Link
                  key={day.date}
                  href={`/protected/history?date=${day.date}`}
                  title={
                    day.count
                      ? `${formatDateForChart(day.date)}: ${formatNumber(day.calories)} kcal`
                      : `${formatDateForChart(day.date)}: No data`
                  }
                  className="rounded-md hover:bg-slate-50"
                >
                  {content}
                </Link>
              ) : (
                <div key={day.date}>{content}</div>
              );
            })}

          </div>

        </div>

        <p className="mt-4 text-xs text-slate-500">
          Dashes represent dates without logged meals.
          Scroll horizontally on smaller screens.
        </p>

      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">

        <h2 className="text-xl font-bold">Daily breakdown</h2>

        <div className="mt-4 divide-y divide-slate-200">

          {dailyData
            .filter((day) => day.date <= today)
            .reverse()
            .map((day) => (
              <Link
                href={`/protected/history?date=${day.date}`}
                key={day.date}
                className="flex items-center justify-between gap-3 py-4"
              >

                <div>
                  <p className="font-medium">
                    {formatDateForChart(day.date)}
                  </p>

                  <p className="text-xs text-slate-500">
                    {day.count} entries
                  </p>
                </div>

                <p className="font-semibold text-emerald-800">
                  {day.count
                    ? `${formatNumber(day.calories)} kcal`
                    : "No data"}
                </p>

              </Link>
            ))}

        </div>
      </section>

    </main>
  );
}

function formatDateForChart(date: string) {
  return new Date(date + "T00:00:00Z").toLocaleDateString(
    "en-IN",
    {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    }
  );
}
