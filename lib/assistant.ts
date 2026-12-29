export type FoodEstimate = {
  name: string;
  calories: number;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
};

export type ChatTurn = { role: "user" | "model"; text: string };
export type AssistantReply = { reply: string; entries: FoodEstimate[] };
export type AssistantResult =
  | { ok: true; data: AssistantReply }
  | { ok: false; error: string };

export const MAX_PROMPT_LENGTH = 1200;
export const MAX_HISTORY_TURNS = 7;
export const MAX_ESTIMATES = 12;

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Common obvious private identifiers; this is not a comprehensive PII detector.
export function hasSensitiveDetails(text: string) {
  return /[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:https?:\/\/|www\.)|\b(?:\+?91[ -]?)?[6-9]\d{9}\b/i.test(text) ||
    /\b(?:my (?:weight|height|age|diagnosis|medical history|address|phone|email|name)|i (?:weigh|am diagnosed)|patient id|aadhar|aadhaar)\b/i.test(text);
}

export function readChatInput(value: unknown): ChatTurn[] | null {
  if (!record(value) || value.consented !== true || !Array.isArray(value.messages)) return null;
  const messages = value.messages;
  if (!messages.length || messages.length > MAX_HISTORY_TURNS || messages.length % 2 !== 1) return null;
  const parsed: ChatTurn[] = [];
  let totalLength = 0;

  for (let i = 0; i < messages.length; i++) {
    const item: unknown = messages[i];
    const role = i % 2 === 0 ? "user" : "model";
    if (!record(item) || item.role !== role || typeof item.text !== "string") return null;
    const text = item.text.trim();
    if (!text || text.length > (role === "user" ? MAX_PROMPT_LENGTH : 4500) || hasSensitiveDetails(text)) return null;
    totalLength += text.length;
    if (totalLength > 14500) return null;
    parsed.push({ role, text });
  }

  return parsed;
}

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 100000;
}

function readEstimate(value: unknown): FoodEstimate | null {
  if (!record(value) || typeof value.name !== "string") return null;
  const name = value.name.trim();
  if (!name || name.length > 160 || /[|\r\n]/.test(name) ||
    /^(?:total|subtotal|grand total|food name|food|name)$/i.test(name) ||
    !isNumber(value.calories)) return null;

  const macros = [value.protein, value.carbs, value.fat];
  if (macros.some((v) => v !== null && !isNumber(v))) return null;

  const round = (n: number | null) => n === null ? null : Math.round(n * 100) / 100;

  return {
    name,
    calories: Math.round(value.calories * 100) / 100,
    protein: round(value.protein as number | null),
    carbs: round(value.carbs as number | null),
    fat: round(value.fat as number | null),
  };
}

export function readAssistantReply(value: unknown): AssistantReply | null {
  if (!record(value) || typeof value.reply !== "string" || !Array.isArray(value.entries)) return null;
  const reply = value.reply.trim();
  if (!reply || reply.length > 1500 || hasSensitiveDetails(reply) || value.entries.length > MAX_ESTIMATES) return null;
  const entries: FoodEstimate[] = [];
  for (const item of value.entries) {
    const entry = readEstimate(item);
    if (!entry || hasSensitiveDetails(entry.name)) return null;
    entries.push(entry);
  }
  return { reply, entries };
}

export function readGeminiResponse(value: unknown): AssistantReply | null {
  if (!record(value) || !Array.isArray(value.candidates)) return null;
  const candidate: unknown = value.candidates[0];
  if (!record(candidate) || candidate.finishReason !== "STOP" || !record(candidate.content) || !Array.isArray(candidate.content.parts)) return null;
  const text = candidate.content.parts
    .filter((part: unknown) => record(part) && part.thought !== true && typeof part.text === "string")
    .map((part: { text: string }) => part.text)
    .join("");
  try {
    return readAssistantReply(JSON.parse(text));
  } catch {
    return null;
  }
}

export function formatFoodEntries(entries: FoodEstimate[]) {
  return entries.map(({ name, calories, protein, carbs, fat }) =>
    [name, calories, protein ?? "-", carbs ?? "-", fat ?? "-"].join(" | ")
  ).join("\n");
}
