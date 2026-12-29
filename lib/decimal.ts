// Accept decimal dots and commas, never thousands separators or scientific notation.
export const DECIMAL_PATTERN = "[0-9]+(?:[.,][0-9]+)?|[.,][0-9]+";

const decimalRegex = new RegExp(`^(?:${DECIMAL_PATTERN})$`);

export function parseDecimal(value: unknown): number {
  if (typeof value !== "string") return NaN;

  const trimmed = value.trim();
  if (!decimalRegex.test(trimmed)) return NaN;

  const parsed = Number(trimmed.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : NaN;
}
