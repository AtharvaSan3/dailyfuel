
import Link from "next/link";

const features = [
  {
    title: "Food logging",
    text: "Record meals, calories and macros. Save your regular foods and calculate nutrition for different portions.",
  },
  {
    title: "Weekly tracking",
    text: "Review your logged intake throughout the week and explore your previous records.",
  },
  {
    title: "Weight history",
    text: "Record your measurements and understand longer-term trends with interactive charts.",
  },
  {
    title: "Paste to Log",
    text: "Import multiple food entries from ChatGPT or other compatible nutrition sources.",
  },
  {
    title: "Saved meals",
    text: "Save combinations of foods and reuse them without entering every ingredient again.",
  },
  {
    title: "Maintenance calculator",
    text: "Estimate your daily maintenance energy needs using your personal measurements and activity level.",
  },
];

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[#f4f6f1] text-slate-900">

      {/* Header */}

      <header className="border-b border-slate-200 bg-white">

        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-4">

          <Link href="/" className="flex items-center gap-2">

            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-800 text-xl font-bold text-white">
              D
            </span>

            <span className="text-xl font-bold tracking-tight text-emerald-800">
              DailyFuel
            </span>

          </Link>

          <Link
            href="/auth/login"
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50"
          >
            Sign in
          </Link>

        </div>

      </header>

      {/* Hero */}

      <section className="mx-auto max-w-6xl px-5 py-16 md:py-24">

        <div className="grid items-center gap-10 lg:grid-cols-2">

          <div>

            <h1 className="text-5xl font-bold leading-tight tracking-tight md:text-6xl">
              Your nutrition,
              <span className="block text-emerald-800">
                all in one place.
              </span>
            </h1>

            <p className="mt-6 max-w-lg text-lg leading-relaxed text-slate-600">
              Log what you eat, save your regular meals,
              track your weight and understand your nutrition
              over time.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">

              <Link
                href="/auth/sign-up"
                className="rounded-xl bg-emerald-800 px-6 py-4 text-center font-semibold text-white hover:bg-emerald-900"
              >
                Create an account
              </Link>

              <Link
                href="/protected"
                className="rounded-xl border border-slate-300 bg-white px-6 py-4 text-center font-semibold"
              >
                Open dashboard
              </Link>

            </div>

            <Link
              href="/calculator"
              className="mt-5 inline-block text-sm font-medium text-emerald-800 underline"
            >
              Try the maintenance calculator
            </Link>

          </div>

          {/* Dashboard illustration */}

          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">

            <div className="flex items-center justify-between">

              <div>
                <p className="text-sm font-semibold text-emerald-800">
                  DailyFuel
                </p>

                <h2 className="mt-1 text-2xl font-bold">
                  Your dashboard
                </h2>
              </div>

              <span className="text-xs text-slate-500">
                Preview
              </span>

            </div>

            <div className="mt-6 rounded-2xl bg-emerald-800 p-6 text-white">

              <p className="text-sm text-emerald-100">
                Daily food log
              </p>

              <p className="mt-2 text-3xl font-bold">
                Track your intake
              </p>

              <p className="mt-2 text-sm text-emerald-100">
                Calories and recorded macros
              </p>

            </div>

            <div className="mt-4 grid grid-cols-3 gap-2">

              {[
                { name: "Protein", color: "bg-emerald-100" },
                { name: "Carbs", color: "bg-orange-100" },
                { name: "Fat", color: "bg-violet-100" },
              ].map((macro) => (
                <div
                  key={macro.name}
                  className={`rounded-xl p-3 ${macro.color}`}
                >
                  <p className="text-xs font-semibold text-slate-700">
                    {macro.name}
                  </p>
                  <p className="mt-2 text-xl font-bold">
                    — g
                  </p>
                </div>
              ))}

            </div>

            <div className="mt-4 rounded-2xl border border-slate-200 p-4">

              <p className="font-semibold">
                Weekly nutrition
              </p>

              <div className="mt-5 flex h-24 items-end gap-3">

                {[40, 65, 55, 80, 60, 90, 70].map(
                  (height, index) => (
                    <div
                      key={index}
                      className="flex-1 rounded-t-md bg-emerald-200"
                      style={{ height: `${height}%` }}
                    />
                  )
                )}

              </div>

              <div className="mt-2 grid grid-cols-7 text-center text-xs text-slate-500">
                {["M", "T", "W", "T", "F", "S", "S"].map(
                  (day, index) => (
                    <span key={index}>{day}</span>
                  )
                )}
              </div>

              <p className="mt-3 text-xs text-slate-500">
                Illustrative chart
              </p>

            </div>

          </div>

        </div>

      </section>

      {/* Features */}

      <section className="mx-auto max-w-6xl px-5 pb-16">

        <h2 className="mb-6 text-3xl font-bold tracking-tight">
          Everything you need to track your nutrition
        </h2>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">

          {features.map((feature) => (
            <article
              key={feature.title}
              className="rounded-2xl border border-slate-200 bg-white p-6"
            >

              <h3 className="text-lg font-bold text-emerald-800">
                {feature.title}
              </h3>

              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                {feature.text}
              </p>

            </article>
          ))}

        </div>

      </section>

      {/* Footer */}

      <footer className="border-t border-slate-200 bg-white">

        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-6 text-sm text-slate-500 sm:flex-row sm:justify-between">

          <span className="font-semibold text-emerald-800">
            DailyFuel
          </span>

          <span>
            Nutrition estimates are informational.
          </span>

        </div>

      </footer>

    </main>
  );
}
