import assert from "node:assert/strict";
import test from "node:test";
import { isAgentId, parsePreferredProvider } from "../lib/agents.ts";
import { hasConfiguredProvider, ProviderRequestError, withProviderFailover } from "../lib/ai-providers.ts";

test("agent ids accept configured options and reject unknown preferences", () => {
  for (const id of ["auto", "gemini", "groq", "openrouter", "nvidia"]) {
    assert.equal(isAgentId(id), true);
  }
  for (const value of ["claude", "", null, 3, {}]) {
    assert.equal(isAgentId(value), false);
    assert.equal(parsePreferredProvider(value), null);
  }
  assert.equal(parsePreferredProvider(undefined), "auto");
});

for (const status of [429, 503]) {
  test(`manual provider falls back after HTTP ${status}`, async () => {
    const calls = [];
    const result = await withProviderFailover(
      "gemini",
      { GEMINI_API_KEY: "gemini-key", GROQ_API_KEY: "groq-key" },
      async provider => {
        calls.push(provider);
        if (provider === "gemini") throw new ProviderRequestError("congested", status);
        return "Groq response";
      },
    );

    assert.deepEqual(calls, ["gemini", "groq"]);
    assert.equal(result.result, "Groq response");
    assert.equal(result.providerUsed, "groq");
    assert.equal(result.usedFallback, true);
    assert.equal(result.fallbackFrom, "gemini");
  });
}

test("providers without keys are skipped and auto uses the first configured provider", async () => {
  const calls = [];
  const result = await withProviderFailover(
    "auto",
    { NVIDIA_API_KEY: "nvidia-key" },
    async provider => {
      calls.push(provider);
      return "NVIDIA response";
    },
  );

  assert.deepEqual(calls, ["nvidia"]);
  assert.equal(result.providerUsed, "nvidia");
  assert.equal(result.usedFallback, true);
  assert.equal(result.fallbackFrom, "gemini");
});

test("a timeout on the selected provider falls back to the next configured provider", async () => {
  const result = await withProviderFailover(
    "gemini",
    { GEMINI_API_KEY: "gemini-key", GROQ_API_KEY: "groq-key" },
    async provider => {
      if (provider === "gemini") throw new ProviderRequestError("timed out", undefined, true);
      return "Groq response";
    },
  );

  assert.equal(result.providerUsed, "groq");
  assert.equal(result.usedFallback, true);
});

test("all missing provider keys produce a clean routing failure without requests", async () => {
  assert.equal(hasConfiguredProvider({}), false);
  let called = false;
  await assert.rejects(
    withProviderFailover("auto", {}, async () => {
      called = true;
      return "unexpected";
    }),
    error => {
      assert.deepEqual(error.failures.map(failure => failure.reason), Array(4).fill("not_configured"));
      return true;
    },
  );
  assert.equal(called, false);
});
