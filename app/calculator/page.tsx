
"use client";

import { DECIMAL_PATTERN, parseDecimal } from "@/lib/decimal";
import { useState, type FormEvent } from "react";
import Link from "next/link";

const activityLevels = [
  { label: "Sedentary — mostly sitting", value: 1.2 },
  { label: "Lightly active", value: 1.375 },
  { label: "Moderately active", value: 1.55 },
  { label: "Very active", value: 1.725 },
  { label: "Extra active — demanding daily activity", value: 1.9 },
];

export default function CalculatorPage() {
  const [result, setResult] = useState<{
    rmr: number;
    maintenance: number;
  } | null>(null);

  const [error, setError] = useState("");

  function calculate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const data = new FormData(event.currentTarget);

    const age = Number(data.get("age"));
    const height = parseDecimal(data.get("height"));
    const weight = parseDecimal(data.get("weight"));
    const sex = String(data.get("sex"));
    const activity = Number(data.get("activity"));

    if (
      !Number.isInteger(age) ||
      age < 19 ||
      age > 78 ||
      !Number.isFinite(height) ||
      height < 120 ||
      height > 230 ||
      !Number.isFinite(weight) ||
      weight < 35 ||
      weight > 300 ||
      !["male", "female"].includes(sex) ||
      !activityLevels.some((level) => level.value === activity)
    ) {
      setError("Please check your details and try again.");
      setResult(null);
      return;
    }

    const rmr =
      10 * weight +
      6.25 * height -
      5 * age +
      (sex === "male" ? 5 : -161);

    const maintenance = rmr * activity;

    setResult({
      rmr: Math.round(rmr),
      maintenance: Math.round(maintenance / 50) * 50,
    });

    setError("");
  }

  const inputStyle =
    "mt-2 w-full rounded-xl border border-slate-200 bg-white p-3 text-slate-900";

  return (
    <main className="min-h-screen bg-[#f3f5ef] text-slate-900">

      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">

          <Link
            href="/"
            className="text-2xl font-bold text-emerald-800"
          >
            DailyFuel
          </Link>

          <Link
            href="/protected"
            className="rounded-xl bg-emerald-800 px-4 py-3 text-sm font-medium text-white"
          >
            Dashboard
          </Link>

        </div>
      </header>

      <div className="mx-auto max-w-3xl space-y-6 p-4 md:p-8">

        <header>
          <h1 className="text-3xl font-bold md:text-4xl">
            Maintenance calculator
          </h1>

          <p className="mt-3 text-slate-500">
            Estimate your daily energy expenditure.
          </p>
        </header>

        <form
          onSubmit={calculate}
          onChange={() => {
            setResult(null);
            setError("");
          }}
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 md:p-8"
        >

          <div className="grid grid-cols-2 gap-4">

            <label className="text-sm font-medium">
              Age (years)

              <input
                name="age"
                type="number"
                min="19"
                max="78"
                step="1"
                placeholder="Enter age"
                required
                className={inputStyle}
              />
            </label>

            <label className="text-sm font-medium">
              Sex used by equation

              <select
                name="sex"
                required
                defaultValue=""
                className={inputStyle}
              >
                <option value="" disabled>Select</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </label>

            <label className="text-sm font-medium">
              Height (cm)

              <input
                name="height"
                type="text"
                inputMode="decimal"
                pattern={DECIMAL_PATTERN}
                title="Use a dot or comma as the decimal separator."
                placeholder="Enter height"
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
            Activity level

            <select
              name="activity"
              defaultValue=""
              required
              className={inputStyle}
            >
              <option value="" disabled>
                Select activity level
              </option>

              {activityLevels.map((level) => (
                <option key={level.value} value={level.value}>
                  {level.label}
                </option>
              ))}
            </select>
          </label>

          {error && (
            <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="w-full rounded-xl bg-emerald-800 py-4 font-semibold text-white hover:bg-emerald-700"
          >
            Calculate maintenance
          </button>

        </form>

        {result && (
          <section className="space-y-4">

            <div className="rounded-2xl bg-emerald-800 p-6 text-white">

              <p className="text-emerald-100">
                Estimated daily maintenance
              </p>

              <h2 className="mt-3 text-4xl font-bold md:text-5xl">
                {result.maintenance.toLocaleString("en-IN")} kcal
              </h2>

              <p className="mt-2 text-sm text-emerald-100">
                Estimated total daily energy expenditure
              </p>

            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <p className="text-sm text-slate-500">
                Estimated resting metabolic rate
              </p>

              <h2 className="mt-2 text-3xl font-bold">
                {result.rmr.toLocaleString("en-IN")} kcal/day
              </h2>

              <p className="mt-3 text-sm text-slate-500">
                Energy expenditure at rest, not a daily
                calorie intake recommendation.
              </p>
            </div>

          </section>
        )}

        <section className="rounded-2xl border border-slate-200 bg-white p-5">

          <h2 className="font-bold">
            About this calculator
          </h2>

          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Calculates estimated resting energy expenditure
            using the Mifflin–St Jeor equation, then applies
            an estimated activity multiplier. Actual energy
            requirements vary between individuals.
          </p>

          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            Intended for generally healthy adults aged 19–78,
            not pregnancy or breastfeeding. It is not a
            medical assessment or a weight-loss prescription.
          </p>

          <a
            href="https://pubmed.ncbi.nlm.nih.gov/2305711/"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-block text-sm font-medium text-emerald-700 underline"
          >
            Scientific reference
          </a>

        </section>

      </div>
    </main>
  );
}
