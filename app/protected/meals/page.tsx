
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

const PATH = "/protected/meals";

const inputStyle =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-slate-900";

const buttonStyle =
  "w-full rounded-xl bg-emerald-800 px-5 py-3 font-semibold text-white hover:bg-emerald-900";

const cardStyle =
  "rounded-2xl border border-slate-200 bg-white p-5 md:p-7";

const mealTypes = [
  "breakfast",
  "lunch",
  "dinner",
  "snack",
  "other",
];

type FoodItem = {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  calories: number;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
};

type MealItem = FoodItem & {
  meal_id: string;
};

type Meal = {
  id: string;
  name: string;
};

function today() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value;

  return `${get("year")}-${get("month")}-${get("day")}`;
}

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const date = new Date(`${value}T00:00:00Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value &&
    value <= today()
  );
}

function formatNumber(value: number) {
  return Number(value.toFixed(1)).toLocaleString("en-IN");
}

function validId(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value
  );
}

async function authenticatedClient() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  return { supabase, user };
}

async function saveMeal(formData: FormData) {
  "use server";

  const { supabase } = await authenticatedClient();

  const name = String(formData.get("name") || "").trim();

  const ids = [
    ...new Set(
      formData.getAll("food_ids").map(String)
    ),
  ];

  if (
    !name ||
    name.length > 200 ||
    ids.length === 0 ||
    ids.length > 100 ||
    !ids.every(validId)
  ) {
    redirect(`${PATH}?error=selection`);
  }

  const { error } = await supabase.rpc(
    "save_meal_from_logs",
    {
      p_name: name,
      p_log_ids: ids,
    }
  );

  if (error) {
    console.error(error.message);
    redirect(`${PATH}?error=save`);
  }

  revalidatePath(PATH);
  redirect(`${PATH}?success=saved`);
}

async function logMeal(formData: FormData) {
  "use server";

  const { supabase, user } = await authenticatedClient();

  const mealId = String(formData.get("meal_id") || "");
  const date = String(formData.get("date") || "");
  const mealType = String(formData.get("meal_type") || "");

  if (
    !validId(mealId) ||
    !validDate(date) ||
    !mealTypes.includes(mealType)
  ) {
    redirect(`${PATH}?error=invalid`);
  }

  const { data: items, error } = await supabase
    .from("meal_items")
    .select("*")
    .eq("meal_id", mealId)
    .eq("user_id", user.id);

  if (error || !items || items.length === 0) {
    redirect(`${PATH}?error=log`);
  }

  const entries = items.map((item) => ({
    user_id: user.id,
    name: item.name,
    log_date: date,
    meal_type: mealType,
    quantity: item.quantity,
    unit: item.unit,
    calories: item.calories,
    protein: item.protein,
    carbs: item.carbs,
    fat: item.fat,
    entry_type: "saved_meal",
  }));

  const { error: insertError } = await supabase
    .from("food_logs")
    .insert(entries);

  if (insertError) {
    console.error(insertError.message);
    redirect(`${PATH}?error=log`);
  }

  revalidatePath("/protected", "layout");

  redirect(`${PATH}?success=logged`);
}

async function deleteMeal(formData: FormData) {
  "use server";

  const { supabase, user } = await authenticatedClient();

  const mealId = String(formData.get("meal_id") || "");

  if (
    !validId(mealId) ||
    formData.get("confirm") !== "yes"
  ) {
    redirect(`${PATH}?error=confirm`);
  }

  const { error } = await supabase
    .from("meals")
    .delete()
    .eq("id", mealId)
    .eq("user_id", user.id);

  if (error) {
    redirect(`${PATH}?error=delete`);
  }

  revalidatePath(PATH);
  redirect(`${PATH}?success=deleted`);
}

function macroTotal(
  items: FoodItem[],
  key: "protein" | "carbs" | "fat"
) {
  if (
    items.length === 0 ||
    items.some((item) => item[key] === null)
  ) {
    return "—";
  }

  return (
    formatNumber(
      items.reduce(
        (total, item) => total + Number(item[key]),
        0
      )
    ) + " g"
  );
}

type PageProps = {
  searchParams: Promise<{
    date?: string;
    success?: string;
    error?: string;
  }>;
};

export default function MealsPage({
  searchParams,
}: PageProps) {
  return (
    <Suspense fallback={<div className="p-8">Loading meals...</div>}>
      <MealsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function MealsContent({
  searchParams,
}: PageProps) {
  const { supabase, user } = await authenticatedClient();

  const params = await searchParams;
  const currentDate = today();

  const selectedDate =
    typeof params.date === "string" &&
    validDate(params.date)
      ? params.date
      : currentDate;

  const [logsResult, mealsResult, itemsResult] =
    await Promise.all([
      supabase
        .from("food_logs")
        .select(
          "id, name, quantity, unit, calories, protein, carbs, fat"
        )
        .eq("user_id", user.id)
        .eq("log_date", selectedDate)
        .order("created_at", { ascending: true }),

      supabase
        .from("meals")
        .select("id, name")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),

      supabase
        .from("meal_items")
        .select(
          "id, meal_id, name, quantity, unit, calories, protein, carbs, fat"
        )
        .eq("user_id", user.id),
    ]);

  if (
    logsResult.error ||
    mealsResult.error ||
    itemsResult.error
  ) {
    return (
      <div className="p-8 text-red-700">
        Could not load meals. Please refresh the page.
      </div>
    );
  }

  const logs = (logsResult.data || []) as FoodItem[];
  const meals = (mealsResult.data || []) as Meal[];
  const mealItems = (itemsResult.data || []) as MealItem[];

  const successMessages: Record<string, string> = {
    saved: "Meal saved successfully.",
    logged: "All meal items added to your food log.",
    deleted: "Saved meal deleted.",
  };

  const errorMessages: Record<string, string> = {
    selection: "Enter a meal name and select 1–100 foods.",
    save: "Could not save the meal. Please try again.",
    log: "Could not log the meal. Please try again.",
    invalid: "Please check the meal and date.",
    confirm: "Confirm deletion before continuing.",
    delete: "Could not delete the meal.",
  };

  return (
    <main className="mx-auto max-w-6xl space-y-7 p-5 md:p-8">

      <header>
        <h1 className="text-3xl font-bold md:text-4xl">
          Saved meals
        </h1>

        <p className="mt-2 text-slate-500">
          Save your regular food combinations and log them again.
        </p>
      </header>

      {params.success && (
        <div className="rounded-xl bg-emerald-100 p-4 text-emerald-800">
          {successMessages[params.success] || "Done."}
        </div>
      )}

      {params.error && (
        <div className="rounded-xl bg-red-50 p-4 text-red-700">
          {errorMessages[params.error] || "Something went wrong."}
        </div>
      )}

      <section className={cardStyle}>

        <h2 className="text-xl font-bold">
          Create a saved meal
        </h2>

        <p className="mt-2 text-sm text-slate-500">
          Select foods from an existing food log.
        </p>

        <form
          method="get"
          action={PATH}
          className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end"
        >
          <label className="flex-1">
            <span className="mb-2 block text-sm font-medium">
              Select date
            </span>

            <input
              type="date"
              name="date"
              defaultValue={selectedDate}
              max={currentDate}
              required
              className={inputStyle}
            />
          </label>

          <button
            className="rounded-xl bg-emerald-800 px-6 py-3 font-semibold text-white"
          >
            Find foods
          </button>
        </form>

        {logs.length === 0 ? (
          <div className="mt-5 rounded-xl bg-slate-50 p-6 text-center text-slate-500">
            No foods logged on this date.
          </div>
        ) : (
          <form action={saveMeal} className="mt-6 space-y-5">

            <div className="space-y-2">

              {logs.map((food) => (
                <label
                  key={food.id}
                  className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-4 hover:bg-emerald-50"
                >
                  <input
                    type="checkbox"
                    name="food_ids"
                    value={food.id}
                    className="h-5 w-5 shrink-0 accent-emerald-700"
                  />

                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">
                      {food.name}
                    </p>

                    <p className="text-sm text-slate-500">
                      {food.quantity} {food.unit}
                    </p>
                  </div>

                  <span className="shrink-0 text-sm font-semibold text-emerald-800">
                    {formatNumber(Number(food.calories))} kcal
                  </span>
                </label>
              ))}

            </div>

            <label className="block">
              <span className="mb-2 block font-medium">
                Meal name
              </span>

              <input
                type="text"
                name="name"
                placeholder="e.g. My usual chicken lunch"
                maxLength={200}
                required
                className={inputStyle}
              />
            </label>

            <button className={buttonStyle}>
              Save selected foods as meal
            </button>

          </form>
        )}

      </section>

      <section className="space-y-4">

        <h2 className="text-2xl font-bold">
          Your saved meals
        </h2>

        {meals.length === 0 && (
          <div className={cardStyle}>
            <p className="text-center text-slate-500">
              Your saved meals will appear here.
            </p>
          </div>
        )}

        <div className="grid gap-5 xl:grid-cols-2">

          {meals.map((meal) => {
            const items = mealItems.filter(
              (item) => item.meal_id === meal.id
            );

            const totalCalories = items.reduce(
              (total, item) =>
                total + Number(item.calories),
              0
            );

            return (
              <article key={meal.id} className={cardStyle}>

                <h3 className="text-xl font-bold">
                  {meal.name}
                </h3>

                <p className="mt-1 text-sm text-slate-500">
                  {items.length} food items
                </p>

                <div className="my-5 rounded-xl bg-emerald-50 p-4">

                  <p className="text-3xl font-bold text-emerald-800">
                    {formatNumber(totalCalories)} kcal
                  </p>

                  <div className="mt-3 grid grid-cols-3 gap-2 text-sm">

                    <div>
                      <p className="text-slate-500">Protein</p>
                      <p className="font-semibold">
                        {macroTotal(items, "protein")}
                      </p>
                    </div>

                    <div>
                      <p className="text-slate-500">Carbs</p>
                      <p className="font-semibold">
                        {macroTotal(items, "carbs")}
                      </p>
                    </div>

                    <div>
                      <p className="text-slate-500">Fat</p>
                      <p className="font-semibold">
                        {macroTotal(items, "fat")}
                      </p>
                    </div>

                  </div>
                </div>

                <div className="divide-y divide-slate-100">

                  {items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div>
                        <p className="font-medium">
                          {item.name}
                        </p>

                        <p className="text-sm text-slate-500">
                          {item.quantity} {item.unit}
                        </p>
                      </div>

                      <p className="shrink-0 text-sm font-medium">
                        {formatNumber(Number(item.calories))} kcal
                      </p>
                    </div>
                  ))}

                </div>

                <form
                  action={logMeal}
                  className="mt-4 space-y-4 border-t border-slate-200 pt-5"
                >

                  <input
                    type="hidden"
                    name="meal_id"
                    value={meal.id}
                  />

                  <div className="grid gap-3 sm:grid-cols-2">

                    <label>
                      <span className="mb-2 block text-sm font-medium">
                        Date
                      </span>

                      <input
                        type="date"
                        name="date"
                        defaultValue={currentDate}
                        max={currentDate}
                        required
                        className={inputStyle}
                      />
                    </label>

                    <label>
                      <span className="mb-2 block text-sm font-medium">
                        Meal category
                      </span>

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

                  <button
                    disabled={items.length === 0}
                    className={`${buttonStyle} disabled:opacity-50`}
                  >
                    + Log entire meal
                  </button>

                </form>

                <details className="mt-5 border-t border-slate-200 pt-4">

                  <summary className="cursor-pointer text-sm font-medium text-red-600">
                    Delete saved meal
                  </summary>

                  <form
                    action={deleteMeal}
                    className="mt-3 space-y-3"
                  >
                    <input
                      type="hidden"
                      name="meal_id"
                      value={meal.id}
                    />

                    <label className="flex items-start gap-2 text-sm">
                      <input
                        type="checkbox"
                        name="confirm"
                        value="yes"
                        required
                        className="mt-1 accent-red-600"
                      />

                      <span>
                        Delete this saved meal. Previously logged foods will remain unchanged.
                      </span>
                    </label>

                    <button className="w-full rounded-xl bg-red-50 p-3 font-medium text-red-700">
                      Confirm deletion
                    </button>

                  </form>
                </details>

              </article>
            );
          })}

        </div>
      </section>
    </main>
  );
}
