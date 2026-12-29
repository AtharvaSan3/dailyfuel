// Server-side configuration. Never import this module into a Client Component.
export function getAssistantAccess(userId: string) {
  const allowed = (process.env.DAILYFUEL_AI_ALLOWED_USER_IDS ?? "")
    .split(",").map((id) => id.trim()).filter(Boolean);
  if (!process.env.GEMINI_API_KEY?.trim() || allowed.length === 0) return "not-configured";
  return allowed.includes(userId) ? "ready" : "not-allowed";
}
