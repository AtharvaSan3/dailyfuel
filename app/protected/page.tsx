
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export default function ProtectedPage() {
  return (
    <Suspense fallback={<p>Loading DailyFuel...</p>}>
      <DashboardContent />
    </Suspense>
  );
}

async function DashboardContent() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const today = ["year", "month", "day"]
    .map((type) => parts.find((p) => p.type === type)?.value)
    .join("-");

  const monday = new Date(today + "T00:00:00Z");

  monday.setUTCDate(
    monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7)
  );

  const weekStart = monday.toISOString().slice(0, 10);

  const { data: logs, error } = await supabase
    .from("food_logs")
    .select("*")
    .eq("user_id", user.id)
    .gte("log_date", weekStart)
    .lte("log_date", today)
    .order("created_at", { ascending: false });

  if (error) {
    return <p>Unable to load food logs: {error.message}</p>;
  }

  const entries = logs ?? [];

  const daily = entries.filter(
    (log) => log.log_date === today
  );

  const calories = daily.reduce(
    (sum, log) => sum + Number(log.calories),
    0
  );

  const weeklyCalories = entries.reduce(
    (sum, log) => sum + Number(log.calories),
    0
  );

  const daysLogged = new Set(
    entries.map((log) => log.log_date)
  ).size;

  const macros = [
    {
      name: "Protein",
      key: "protein",
      color: "text-emerald-600",
    },
    {
      name: "Carbs",
      key: "carbs",
      color: "text-amber-600",
    },
    {
      name: "Fat",
      key: "fat",
      color: "text-violet-600",
    },
  ];

  return (
    <main className="min-h-screen w-full rounded-2xl bg-[#f3f5ef] p-4 text-slate-900 md:p-8">
      <div className="mx-auto max-w-6xl space-y-6">

        <header>
          <p className="font-bold text-emerald-700">
            DailyFuel
          </p>

          <h1 className="mt-2 text-3xl font-bold md:text-4xl">
            Your dashboard
          </h1>

          <p className="mt-1 text-slate-500">
            {new Date(
              today + "T12:00:00"
            ).toLocaleDateString("en-IN", {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </p>
        </header>

        <div className="grid gap-4 md:grid-cols-2">

          <section className="rounded-2xl bg-emerald-800 p-6 text-white">
            <p className="text-emerald-100">
              Today's calories
            </p>

            <h2 className="mt-3 text-5xl font-bold">
              {Math.round(calories)}
              <span className="ml-2 text-xl">kcal</span>
            </h2>

            <p className="mt-4 text-sm text-emerald-100">
              {daily.length} food entries today
            </p>
          </section>

          <section className="rounded-2xl border bg-white p-6">
            <p className="text-slate-500">
              Weekly calories logged
            </p>

            <h2 className="mt-3 text-4xl font-bold">
              {Math.round(weeklyCalories).toLocaleString()} kcal
            </h2>

            <p className="mt-3 text-sm text-slate-500">
              {daysLogged} of 7 days logged
            </p>

            <p className="mt-1 text-xs text-slate-500">
              Week beginning {weekStart}
            </p>
          </section>

        </div>

        <div className="grid grid-cols-3 gap-3">
          {macros.map((macro) => {
            const known = daily.filter(
              (log) => log[macro.key] != null
            );

            const total = known.reduce(
              (sum, log) => sum + Number(log[macro.key]),
              0
            );

            return (
              <section
                key={macro.key}
                className="rounded-2xl border bg-white p-4"
              >
                <p className="text-sm text-slate-500">
                  {macro.name}
                </p>

                <h2
                  className={`mt-2 text-2xl font-bold ${macro.color}`}
                >
                  {known.length
                    ? `${Math.round(total)} g`
                    : "—"}
                </h2>

                {known.length < daily.length && (
                  <p className="mt-1 text-xs text-slate-500">
                    Incomplete data
                  </p>
                )}
              </section>
            );
          })}
        </div>

        <section className="rounded-2xl border bg-white p-5">
          <h2 className="text-xl font-bold">
            Today's food log
          </h2>

          {daily.length === 0 ? (
            <div className="py-12 text-center text-slate-500">
              <p className="font-medium">
                No foods logged today
              </p>

              <p className="mt-2 text-sm">
                Your food entries will appear here.
              </p>
            </div>
          ) : (
            <div className="mt-4 divide-y">
              {daily.map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between gap-4 py-4"
                >
                  <div>
                    <p className="font-semibold">
                      {log.name}
                    </p>

                    <p className="text-sm capitalize text-slate-500">
                      {log.meal_type}
                    </p>
                  </div>

                  <p className="font-bold">
                    {Number(log.calories)} kcal
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

      </div>
    </main>
  );
}
