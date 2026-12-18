
"use client";

import { useState } from "react";

const prompt = `Whenever I ask for DailyFuel format, return my requested food entries, one food per line, in this exact format:

Food name | Calories | Protein | Carbs | Fat

Use kcal and grams, numeric values only for nutrition, and a dash for unknown macros. Do not include a total row, headings or additional commentary. Include portion details in the food name.`;

export default function RecommendedPrompt() {
  const [status, setStatus] = useState("");

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(prompt);
      setStatus("Prompt copied successfully!");
    } catch {
      setStatus("Please select and copy the prompt manually.");
    }
  }

  return (
    <details className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">

      <summary className="cursor-pointer font-bold text-emerald-800">
        Recommended ChatGPT prompt
      </summary>

      <p className="mt-3 text-sm leading-relaxed text-slate-600">
        Copy this prompt into your ChatGPT conversation.
        Whenever you ask for DailyFuel format, you will
        receive food entries ready to import.
      </p>

      <textarea
        readOnly
        value={prompt}
        rows={9}
        aria-label="Recommended ChatGPT prompt"
        className="mt-4 w-full rounded-xl border border-emerald-200 bg-white p-4 text-sm leading-relaxed text-slate-700"
      />

      <button
        type="button"
        onClick={copyPrompt}
        className="mt-3 w-full rounded-xl bg-emerald-800 py-3 font-semibold text-white hover:bg-emerald-700"
      >
        {status === "Prompt copied successfully!"
          ? "✓ Copied!"
          : "Copy prompt"}
      </button>

      <p aria-live="polite" className="mt-2 text-sm text-emerald-800">
        {status}
      </p>

    </details>
  );
}
