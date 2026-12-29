# AI Assistant (limited beta)

The assistant uses Google Gemini 3.1 Flash-Lite via a server action. No extra package or database migration is required.

## Configure

1. Create a Gemini API key in [Google AI Studio](https://aistudio.google.com/apikey). Choose an eligible free-tier project and leave billing disabled if you want to avoid paid usage.
2. In Supabase, open Authentication → Users. Copy the UUID of each approved adult tester in a supported region (start with the owner account).
3. Add two **server-only** variables in Vercel Settings → Environment Variables (Production, and Preview only if required):
   - `GEMINI_API_KEY`: the API key from Google AI Studio.
   - `DAILYFUEL_AI_ALLOWED_USER_IDS`: comma-separated Supabase user UUIDs, e.g. `uuid-1,uuid-2`.
   For local use, add these to your ignored `.env.local`. Never commit actual keys.
4. Redeploy the app. Sign in as an approved user, open AI Assistant, read the disclosure and opt in. Without both variables, Gemini is disabled.

The feature is limited to approved adult testers. Google may use free-tier inputs and outputs to improve its products; do not submit personal, sensitive, or confidential information. DailyFuel sends only the submitted chat turns, never database records, user IDs or credentials. It does not save chat transcripts. The assistant estimates ordinary food composition, not personal calorie targets or medical advice.

## Logging

The model returns a structured object with a short explanation and an array of food estimates. The application validates the response and formats it for the existing Paste to Log form. Click **Review and log**, edit if necessary, choose Preview entries, select date and meal, then save. Nothing is logged automatically.

## Verification

Run `node --test tests/decimal.test.mjs tests/assistant.test.mjs` with Node.js 24. A real Gemini API test requires your own key. The per-instance throttling is best-effort on serverless; the eligible free-tier project's Google quotas are the global limit. Do not enable paid billing unless you explicitly want paid usage. Before opening to more testers, add durable per-account quotas and review regional restrictions and Google terms.
