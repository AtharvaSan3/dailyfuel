import { test } from "node:test";
import assert from "node:assert/strict";
import { formatFoodEntries, readChatInput, readAssistantReply, readGeminiResponse } from "../lib/assistant.ts";

const user = { role: "user", text: "Estimate a 90 g brownie." };
const valid = { reply: "Approximate values for a 90 g brownie.", entries: [
  { name: "Brownie (90 g)", calories: 333, protein: 6.75, carbs: 49.5, fat: null },
] };

test("requires opt-in, limits turns, and rejects wrong role order", () => {
  assert.deepEqual(readChatInput({ consented: true, messages: [user] }), [user]);
  assert.equal(readChatInput({ consented: false, messages: [user] }), null);
  assert.equal(readChatInput({ consented: true, messages: [{ role: "model", text: "hello" }] }), null);
  assert.equal(readChatInput({ consented: true, messages: [user, user, user] }), null);
  assert.equal(readChatInput({ consented: true, messages: [user, { role: "model", text: "OK" }] }), null);
  assert.equal(readChatInput({ consented: true, messages: [{ ...user, text: "x".repeat(1201) }] }), null);
});

test("blocks obvious private identifiers before API calls", () => {
  for (const text of ["my weight is 90 kg", "my email is user@example.com", "https://example.com", "my diagnosis is private", "9876543210"]) {
    assert.equal(readChatInput({ consented: true, messages: [{ role: "user", text }] }), null);
  }
});

test("validates estimates and preserves null macros", () => {
  assert.deepEqual(readAssistantReply(valid), valid);
  assert.equal(formatFoodEntries(valid.entries), "Brownie (90 g) | 333 | 6.75 | 49.5 | -");
  assert.deepEqual(readAssistantReply({ reply: "How many grams?", entries: [] }), { reply: "How many grams?", entries: [] });
  for (const entry of [
    { ...valid.entries[0], calories: -1 },
    { ...valid.entries[0], calories: "333" },
    { ...valid.entries[0], protein: NaN },
    { ...valid.entries[0], fat: undefined },
    { ...valid.entries[0], name: "Food|bad" },
    { ...valid.entries[0], name: "Total" },
    { ...valid.entries[0], name: "One\nTwo" },
  ]) assert.equal(readAssistantReply({ reply: "Estimate", entries: [entry] }), null);
  assert.equal(readAssistantReply({ reply: "Estimate", entries: Array(13).fill(valid.entries[0]) }), null);
});

test("handles structured provider responses, blocked answers, and invalid JSON", () => {
  const response = { candidates: [{ finishReason: "STOP", content: { parts: [{ thought: true, text: "internal" }, { text: JSON.stringify(valid) }] } }] };
  assert.deepEqual(readGeminiResponse(response), valid);
  assert.equal(readGeminiResponse({ candidates: [] }), null);
  assert.equal(readGeminiResponse({ candidates: [{ ...response.candidates[0], finishReason: "MAX_TOKENS" }] }), null);
  assert.equal(readGeminiResponse({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: "bad json" }] } }] }), null);
});
