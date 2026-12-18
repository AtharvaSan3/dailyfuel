
"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";

type Entry = {
  name: string;
  calories: number;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
};

function readNumber(
  value: string,
  optional: boolean,
  unit: "kcal" | "g"
) {
  const cleaned = value.trim();

  if (
    optional &&
    ["", "-", "—", "unknown", "n/a"].includes(
      cleaned.toLowerCase()
    )
  ) {
    return null;
  }

  const pattern =
    unit === "kcal"
      ? /^\d+(?:\.\d+)?(?:\s*kcal)?$/i
      : /^\d+(?:\.\d+)?(?:\s*g)?$/i;

  if (!pattern.test(cleaned)) {
    throw new Error("Invalid numeric value");
  }

  const result = Number.parseFloat(cleaned);

  if (!Number.isFinite(result) || result < 0) {
    throw new Error("Invalid numeric value");
  }

  return result;
}

function SaveButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();

  return (
    <button
      disabled={disabled || pending}
      className="w-full rounded-xl bg-emerald-800 py-4 font-semibold text-white disabled:opacity-50"
    >
      {pending ? "Saving entries..." : "Save all food entries"}
    </button>
  );
}

export default function ImportForm({
  today,
  saveAction,
}: {
  today: string;
  saveAction: (formData: FormData) => Promise<void>;
}) {
  const [raw, setRaw] = useState("");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [error, setError] = useState("");

  function parseEntries() {
    const lines = raw.split(/\r?\n/);
    const parsed: Entry[] = [];

    setEntries([]);
    setError("");

    for (let i = 0; i < lines.length; i++) {
      let line = lines[i].trim().replace(/\*\*/g, "");

      if (
        !line ||
        /^```(?:text|markdown|csv)?$/i.test(line) ||
        /^[:|\s-]+$/.test(line)
      ) {
        continue;
      }

      if (line.startsWith("|")) {
        line = line.slice(1);

        if (line.endsWith("|")) {
          line = line.slice(0, -1);
        }
      }

      const fields = line
        .split("|")
        .map((field) => field.trim());

      if (
        ["food", "food name", "name"].includes(
          fields[0]?.toLowerCase()
        ) &&
        /calorie|kcal/i.test(fields[1] ?? "")
      ) {
        continue;
      }

      if (
        fields.length !== 5 ||
        !fields[0] ||
        fields[0].length > 200
      ) {
        setError(
          `Line ${i + 1}: Expected food name, calories, protein, carbs and fat separated by vertical bars.`
        );
        return;
      }

      try {
        const calories = readNumber(fields[1], false, "kcal");

        if (calories === null) {
          throw new Error("Calories are required");
        }

        parsed.push({
          name: fields[0],
          calories,
          protein: readNumber(fields[2], true, "g"),
          carbs: readNumber(fields[3], true, "g"),
          fat: readNumber(fields[4], true, "g"),
        });
      } catch {
        setError(`Line ${i + 1}: Check the nutrition numbers.`);
        return;
      }
    }

    if (parsed.length === 0 || parsed.length > 100) {
      setError("Import between 1 and 100 food entries at a time.");
      return;
    }

    setEntries(parsed);
  }

  const totalCalories = entries.reduce(
    (sum, entry) => sum + entry.calories,
    0
  );

  const sumMacro = (
    macro: "protein" | "carbs" | "fat"
  ) => {
    const known = entries.filter(
      (entry) => entry[macro] !== null
    );

    if (!known.length) return "—";

    const total = known.reduce(
      (sum, entry) => sum + Number(entry[macro]),
      0
    );

    return `${total.toFixed(1)}${
      known.length < entries.length ? " (partial)" : ""
    }`;
  };

  const inputStyle =
    "mt-2 w-full rounded-xl border border-slate-200 bg-white p-3 text-slate-900";

  return (
    <div className="space-y-5">

      <section className="rounded-2xl border border-slate-200 bg-white p-5">

        <h2 className="text-lg font-bold">
          Paste food details
        </h2>

        <p className="mt-2 text-sm text-slate-500">
          Format: Food name | Calories | Protein | Carbs | Fat
        </p>

        <textarea
          rows={8}
          maxLength={50000}
          value={raw}
          onChange={(event) => {
            setRaw(event.target.value);
            setEntries([]);
            setError("");
          }}
          placeholder={
            "Brownie | 333 | 6.75 | 49.5 | 15.3\nProtein bar | 210 | 20 | 19 | 6"
          }
          className="mt-4 w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm outline-none focus:border-emerald-700"
        />

        <p className="mt-2 text-xs text-slate-500">
          Use a dash for unknown protein, carbs or fat.
          Calories are required. Do not include a total row.
        </p>

        {error && (
          <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <button
          type="button"
          onClick={parseEntries}
          className="mt-4 w-full rounded-xl bg-emerald-800 py-3 font-semibold text-white"
        >
          Preview entries
        </button>

      </section>

      {entries.length > 0 && (
        <form
          action={saveAction}
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5"
        >

          <h2 className="text-xl font-bold">
            Review {entries.length} entries
          </h2>

          <input
            type="hidden"
            name="entries"
            value={JSON.stringify(entries)}
          />

          <div className="divide-y divide-slate-200">

            {entries.map((entry, index) => (
              <div key={index} className="py-4">

                <div className="flex justify-between gap-3">
                  <p className="font-semibold">{entry.name}</p>
                  <p className="font-bold text-emerald-700">
                    {entry.calories} kcal
                  </p>
                </div>

                <p className="mt-2 text-sm text-slate-500">
                  P: {entry.protein ?? "—"} g ·
                  C: {entry.carbs ?? "—"} g ·
                  F: {entry.fat ?? "—"} g
                </p>

              </div>
            ))}

          </div>

          <div className="rounded-xl bg-emerald-50 p-4">
            <p className="text-sm text-emerald-700">Import total</p>

            <h2 className="mt-2 text-3xl font-bold text-emerald-800">
              {totalCalories.toFixed(1)} kcal
            </h2>

            <div className="mt-3 grid grid-cols-3 gap-3 text-sm">
              <p>Protein: {sumMacro("protein")} g</p>
              <p>Carbs: {sumMacro("carbs")} g</p>
              <p>Fat: {sumMacro("fat")} g</p>
            </div>
          </div>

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
              Meal category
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

          <SaveButton disabled={entries.length === 0} />

        </form>
      )}

    </div>
  );
}
