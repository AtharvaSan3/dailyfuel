
"use client";

import { DECIMAL_PATTERN, parseDecimal } from "@/lib/decimal";
import { useState } from "react";

type Food = {
  id: string;
  name: string;
  serving_size: number;
  serving_unit: string;
  calories: number;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
};

export default function PortionForm({
  food,
  today,
  logAction,
}: {
  food: Food;
  today: string;
  logAction: (formData: FormData) => Promise<void>;
}) {
  const [quantity, setQuantity] = useState(
    String(food.serving_size)
  );

  const amount = parseDecimal(quantity);
  const valid = Number.isFinite(amount) && amount >= 0.001;
  const multiplier = valid ? amount / food.serving_size : 0;

  function calculate(value: number | null) {
    return !valid || value == null
      ? "—"
      : (Number(value) * multiplier).toFixed(1);
  }

  return (
    <form action={logAction} className="mt-4 space-y-4">

      <input type="hidden" name="food_id" value={food.id} />

      <label className="block text-sm font-medium">
        Quantity ({food.serving_unit})

        <input
          name="quantity"
          type="text"
          inputMode="decimal"
          pattern={DECIMAL_PATTERN}
          title="Use a dot or comma as the decimal separator."
          required
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          className="mt-2 w-full rounded-xl border border-slate-200 bg-white p-3 text-slate-900"
        />
      </label>

      <div className="rounded-xl bg-emerald-50 p-4">
        <p className="text-2xl font-bold text-emerald-800">
          {calculate(food.calories)} kcal
        </p>

        <div className="mt-3 grid grid-cols-3 gap-2 text-sm">
          <p>Protein: {calculate(food.protein)} g</p>
          <p>Carbs: {calculate(food.carbs)} g</p>
          <p>Fat: {calculate(food.fat)} g</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm">
          Date
          <input
            type="date"
            name="date"
            defaultValue={today}
            max={today}
            required
            className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-3"
          />
        </label>

        <label className="text-sm">
          Meal
          <select
            name="meal_type"
            defaultValue="other"
            className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-3"
          >
            <option value="breakfast">Breakfast</option>
            <option value="lunch">Lunch</option>
            <option value="dinner">Dinner</option>
            <option value="snack">Snack</option>
            <option value="other">Other</option>
          </select>
        </label>
      </div>

      <button
        disabled={!valid}
        className="w-full rounded-xl bg-emerald-800 py-3 font-semibold text-white disabled:opacity-50"
      >
        Add to food log
      </button>

    </form>
  );
}
