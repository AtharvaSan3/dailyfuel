
import { DECIMAL_PATTERN, parseDecimal } from "@/lib/decimal";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import PortionForm from "./portion-form";

const PATH = "/protected/foods";

const inputStyle =
  "mt-1 w-full rounded-lg border border-slate-200 bg-white p-3 text-slate-900";

const buttonStyle =
  "w-full rounded-xl bg-emerald-800 py-3 font-semibold text-white hover:bg-emerald-900";

type FoodValues = {
  name: string;
  brand: string | null;
  serving_size: number;
  serving_unit: string;
  calories: number;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
};

type SearchParams = Promise<{
  q?: string;
  error?: string;
  success?: string;
}>;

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

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const date = new Date(value + "T00:00:00Z");

  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value &&
    value <= getToday()
  );
}

function validId(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value
  );
}

async function getAuthenticatedClient() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login");

  return { supabase, user };
}

function readFoodValues(formData: FormData): FoodValues | null {
  const name = String(formData.get("name") ?? "").trim();
  const brand = String(formData.get("brand") ?? "").trim();

  const servingSize = parseDecimal(formData.get("serving_size"));
  const unit = String(formData.get("serving_unit") ?? "g");

  const rawCalories = String(formData.get("calories") ?? "");
  const calories = parseDecimal(rawCalories);

  function optionalNumber(key: string) {
    const value = String(formData.get(key) ?? "").trim();

    return value === "" ? null : parseDecimal(value);
  }

  const protein = optionalNumber("protein");
  const carbs = optionalNumber("carbs");
  const fat = optionalNumber("fat");

  if (
    !name ||
    name.length > 200 ||
    brand.length > 200 ||
    !Number.isFinite(servingSize) ||
    servingSize < 0.001 ||
    !rawCalories.trim() ||
    !Number.isFinite(calories) ||
    calories < 0 ||
    !["g", "ml", "piece", "serving"].includes(unit) ||
    [protein, carbs, fat].some(
      (v) => v !== null && (!Number.isFinite(v) || v < 0)
    )
  ) {
    return null;
  }

  return {
    name,
    brand: brand || null,
    serving_size: servingSize,
    serving_unit: unit,
    calories,
    protein,
    carbs,
    fat,
  };
}

async function registerFood(formData: FormData) {
  "use server";

  const { supabase, user } = await getAuthenticatedClient();

  const values = readFoodValues(formData);

  if (!values) {
    redirect(`${PATH}?error=invalid`);
  }

  const { error } = await supabase.from("foods").insert({
    user_id: user.id,
    ...values,
  });

  if (error) {
    console.error(error.message);
    redirect(`${PATH}?error=save`);
  }

  revalidatePath(PATH);

  redirect(`${PATH}?success=created`);
}

async function editFood(formData: FormData) {
  "use server";

  const { supabase, user } = await getAuthenticatedClient();

  const id = String(formData.get("id") ?? "");
  const values = readFoodValues(formData);

  if (!validId(id) || !values) {
    redirect(`${PATH}?error=invalid`);
  }

  const { data, error } = await supabase
    .from("foods")
    .update(values)
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id")
    .maybeSingle();

  if (error || !data) {
    console.error(error?.message || "Food not found");
    redirect(`${PATH}?error=edit`);
  }

  revalidatePath(PATH);

  redirect(`${PATH}?success=edited`);
}

async function deleteFood(formData: FormData) {
  "use server";

  const { supabase, user } = await getAuthenticatedClient();

  const id = String(formData.get("id") ?? "");

  if (!validId(id)) {
    redirect(`${PATH}?error=invalid`);
  }

  if (formData.get("confirm") !== "yes") {
    redirect(`${PATH}?error=confirm`);
  }

  const { data, error } = await supabase
    .from("foods")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id")
    .maybeSingle();

  if (error || !data) {
    console.error(error?.message || "Food not found");
    redirect(`${PATH}?error=delete`);
  }

  revalidatePath(PATH);

  redirect(`${PATH}?success=deleted`);
}

async function logSavedFood(formData: FormData) {
  "use server";

  const { supabase, user } = await getAuthenticatedClient();

  const id = String(formData.get("food_id") ?? "");
  const quantity = parseDecimal(formData.get("quantity"));
  const date = String(formData.get("date") ?? "");
  const meal = String(formData.get("meal_type") ?? "other");

  if (
    !validId(id) ||
    !Number.isFinite(quantity) ||
    quantity < 0.001 ||
    !validDate(date) ||
    !["breakfast", "lunch", "dinner", "snack", "other"].includes(meal)
  ) {
    redirect(`${PATH}?error=invalid`);
  }

  const { data: food, error: foodError } = await supabase
    .from("foods")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  if (foodError || !food) {
    redirect(`${PATH}?error=log`);
  }

  const multiplier = quantity / Number(food.serving_size);

  function scale(value: number | null) {
    return value == null
      ? null
      : Math.round(Number(value) * multiplier * 100) / 100;
  }

  const calories = scale(food.calories);
  const protein = scale(food.protein);
  const carbs = scale(food.carbs);
  const fat = scale(food.fat);

  if (
    calories === null ||
    [calories, protein, carbs, fat].some(
      (v) => v !== null && (!Number.isFinite(v) || v < 0)
    )
  ) {
    redirect(`${PATH}?error=invalid`);
  }

  const { error } = await supabase.from("food_logs").insert({
    user_id: user.id,
    name: food.name,
    log_date: date,
    meal_type: meal,
    quantity,
    unit: food.serving_unit,
    calories,
    protein,
    carbs,
    fat,
    entry_type: "saved_food",
  });

  if (error) {
    console.error(error.message);
    redirect(`${PATH}?error=log`);
  }

  revalidatePath("/protected", "layout");

  if (date === getToday()) {
    redirect("/protected");
  }

  redirect(`/protected/history?date=${date}`);
}

async function toggleFavorite(formData: FormData) {
  "use server";

  const { supabase, user } = await getAuthenticatedClient();

  const id = String(formData.get("id") ?? "");
  const favorite = formData.get("favorite") === "true";

  if (!validId(id)) {
    redirect(`${PATH}?error=invalid`);
  }

  const { data, error } = await supabase
    .from("foods")
    .update({ is_favorite: favorite })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id")
    .maybeSingle();

  if (error || !data) {
    redirect(`${PATH}?error=favorite`);
  }

  revalidatePath(PATH);
  redirect(PATH);
}

function FoodFields({ food }: { food?: FoodValues }) {
  return (
    <>
      <label className="block text-sm font-medium">
        Food name

        <input
          name="name"
          required
          maxLength={200}
          defaultValue={food?.name ?? ""}
          placeholder="e.g. Salted caramel gelato"
          className={inputStyle}
        />
      </label>

      <label className="block text-sm font-medium">
        Brand (optional)

        <input
          name="brand"
          maxLength={200}
          defaultValue={food?.brand ?? ""}
          placeholder="e.g. Noice"
          className={inputStyle}
        />
      </label>

      <div className="grid grid-cols-2 gap-3">

        <label className="min-w-0 text-sm">
          Serving size

          <input
            name="serving_size"
            type="text"
            inputMode="decimal"
            pattern={DECIMAL_PATTERN}
            title="Use a dot or comma as the decimal separator."
            defaultValue={food?.serving_size ?? 100}
            required
            className={inputStyle}
          />
        </label>

        <label className="min-w-0 text-sm">
          Unit

          <select
            name="serving_unit"
            defaultValue={food?.serving_unit ?? "g"}
            className={inputStyle}
          >
            <option value="g">Grams</option>
            <option value="ml">Millilitres</option>
            <option value="piece">Piece</option>
            <option value="serving">Serving</option>
          </select>
        </label>

      </div>

      <p className="text-sm text-slate-500">
        Enter nutrition for the serving size specified above.
      </p>

      <label className="block text-sm">
        Calories (kcal)

        <input
          name="calories"
          type="text"
          inputMode="decimal"
          pattern={DECIMAL_PATTERN}
          title="Use a dot or comma as the decimal separator."
          required
          defaultValue={food?.calories ?? ""}
          className={inputStyle}
        />
      </label>

      <div className="grid grid-cols-3 gap-2">

        <label className="min-w-0 text-sm">
          Protein (g)

          <input
            name="protein"
            type="text"
            inputMode="decimal"
            pattern={DECIMAL_PATTERN}
            title="Use a dot or comma as the decimal separator."
            placeholder="Optional"
            defaultValue={food?.protein ?? ""}
            className={inputStyle}
          />
        </label>

        <label className="min-w-0 text-sm">
          Carbs (g)

          <input
            name="carbs"
            type="text"
            inputMode="decimal"
            pattern={DECIMAL_PATTERN}
            title="Use a dot or comma as the decimal separator."
            placeholder="Optional"
            defaultValue={food?.carbs ?? ""}
            className={inputStyle}
          />
        </label>

        <label className="min-w-0 text-sm">
          Fat (g)

          <input
            name="fat"
            type="text"
            inputMode="decimal"
            pattern={DECIMAL_PATTERN}
            title="Use a dot or comma as the decimal separator."
            placeholder="Optional"
            defaultValue={food?.fat ?? ""}
            className={inputStyle}
          />
        </label>

      </div>
    </>
  );
}

export default function FoodsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<p className="p-6">Loading food library...</p>}>
      <FoodsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function FoodsContent({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { supabase, user } = await getAuthenticatedClient();

  const params = await searchParams;

  const query =
    typeof params.q === "string" ? params.q.trim() : "";

  const { data, error } = await supabase
    .from("foods")
    .select("*")
    .eq("user_id", user.id)
    .order("is_favorite", { ascending: false })
    .order("name", { ascending: true });

  const foods = (data ?? []).filter((food) =>
    `${food.name} ${food.brand ?? ""}`
      .toLowerCase()
      .includes(query.toLowerCase())
  );

  const successMessages: Record<string, string> = {
    created: "Food registered successfully.",
    edited: "Food updated successfully.",
    deleted: "Food removed from your library.",
  };

  const errorMessages: Record<string, string> = {
    invalid: "Please check the values you entered.",
    save: "Could not save the food.",
    edit: "Could not update the food.",
    delete: "Could not delete the food.",
    log: "Could not log the food.",
    favorite: "Could not update favorite.",
    confirm: "Please confirm deletion first.",
  };

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-4 md:p-8">

      <header>

        <h1 className="text-3xl font-bold">
          Food Library
        </h1>

        <p className="mt-2 text-slate-500">
          Register your foods once and reuse them anytime.
        </p>

      </header>

      {params.success && (
        <div
          role="status"
          className="rounded-xl bg-emerald-100 p-4 text-emerald-800"
        >
          {successMessages[params.success] || "Done."}
        </div>
      )}

      {(error || params.error) && (
        <div
          role="alert"
          className="rounded-xl bg-red-50 p-4 text-red-700"
        >
          {error
            ? "Could not load food library."
            : errorMessages[params.error ?? ""] ||
              "Unable to complete the request."}
        </div>
      )}

      {/* Register food */}

      <details className="rounded-2xl border border-slate-200 bg-white p-5">

        <summary className="cursor-pointer text-lg font-bold text-emerald-700">
          + Register new food
        </summary>

        <form
          action={registerFood}
          className="mt-5 space-y-4"
        >

          <FoodFields />

          <button className={buttonStyle}>
            Save to library
          </button>

        </form>

      </details>

      {/* Search foods */}

      <form
        method="get"
        action={PATH}
        className="flex gap-3 rounded-2xl bg-white p-4"
      >

        <input
          name="q"
          defaultValue={query}
          aria-label="Search saved foods"
          placeholder="Search saved foods..."
          className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white p-3"
        />

        <button className="rounded-xl bg-emerald-800 px-4 text-white">
          Search
        </button>

      </form>

      <p className="text-sm text-slate-500">
        {foods.length} {foods.length === 1 ? "food" : "foods"}
        {query ? " found" : " in your library"}
      </p>

      {!error && foods.length === 0 && (
        <div className="rounded-2xl bg-white p-8 text-center text-slate-500">
          No matching saved foods.
        </div>
      )}

      {/* Food cards */}

      <div className="grid items-start gap-4 lg:grid-cols-2">

        {foods.map((food) => (
          <article
            key={food.id}
            className="rounded-2xl border border-slate-200 bg-white p-5"
          >

            <div className="flex justify-between gap-3">

              <div className="min-w-0">

                <h2 className="break-words text-lg font-bold">
                  {food.name}
                </h2>

                {food.brand && (
                  <p className="break-words text-sm text-slate-500">
                    {food.brand}
                  </p>
                )}

              </div>

              <form action={toggleFavorite}>

                <input
                  type="hidden"
                  name="id"
                  value={food.id}
                />

                <input
                  type="hidden"
                  name="favorite"
                  value={String(!food.is_favorite)}
                />

                <button
                  aria-label={
                    food.is_favorite
                      ? "Remove from favorites"
                      : "Add to favorites"
                  }
                  className="text-2xl text-amber-500"
                >
                  {food.is_favorite ? "★" : "☆"}
                </button>

              </form>

            </div>

            <p className="mt-3 text-xl font-bold text-emerald-800">
              {food.calories} kcal
            </p>

            <p className="text-sm text-slate-500">
              Per {food.serving_size} {food.serving_unit}
            </p>

            <div className="mt-4 grid grid-cols-3 gap-2 text-sm">

              <div>
                <p className="text-slate-500">Protein</p>
                <p className="font-medium">
                  {food.protein == null ? "—" : `${food.protein} g`}
                </p>
              </div>

              <div>
                <p className="text-slate-500">Carbs</p>
                <p className="font-medium">
                  {food.carbs == null ? "—" : `${food.carbs} g`}
                </p>
              </div>

              <div>
                <p className="text-slate-500">Fat</p>
                <p className="font-medium">
                  {food.fat == null ? "—" : `${food.fat} g`}
                </p>
              </div>

            </div>

            {/* Log this food */}

            <details className="mt-4 border-t border-slate-200 pt-4">

              <summary className="cursor-pointer font-medium text-emerald-700">
                + Log this food
              </summary>

              <PortionForm
                food={food}
                today={getToday()}
                logAction={logSavedFood}
              />

            </details>

            {/* Edit food */}

            <details className="mt-4 border-t border-slate-200 pt-4">

              <summary className="cursor-pointer font-medium text-emerald-700">
                Edit food
              </summary>

              <form
                action={editFood}
                className="mt-5 space-y-4"
              >

                <input
                  type="hidden"
                  name="id"
                  value={food.id}
                />

                <FoodFields food={food} />

                <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                  Changes only apply to future food logs.
                  Previous entries and saved meals will remain unchanged.
                </p>

                <button className={buttonStyle}>
                  Save changes
                </button>

              </form>

            </details>

            {/* Delete food */}

            <details className="mt-4 border-t border-slate-200 pt-4">

              <summary className="cursor-pointer font-medium text-red-600">
                Delete food
              </summary>

              <form
                action={deleteFood}
                className="mt-4 space-y-4"
              >

                <input
                  type="hidden"
                  name="id"
                  value={food.id}
                />

                <div className="rounded-xl bg-red-50 p-4">

                  <p className="text-sm text-red-700">
                    This will remove the food from your library.
                    Previous food logs and saved meals will remain unchanged.
                  </p>

                  <label className="mt-3 flex items-start gap-3 text-sm text-red-800">

                    <input
                      type="checkbox"
                      name="confirm"
                      value="yes"
                      required
                      className="mt-1 h-4 w-4 shrink-0 accent-red-600"
                    />

                    I confirm that I want to delete this food.

                  </label>

                </div>

                <button className="w-full rounded-xl bg-red-600 py-3 font-semibold text-white hover:bg-red-700">
                  Confirm deletion
                </button>

              </form>

            </details>

          </article>
        ))}

      </div>

    </main>
  );
}
