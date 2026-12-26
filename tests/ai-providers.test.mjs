import assert from "node:assert/strict";
import test from "node:test";
import { isAgentId, parsePreferredProvider } from "../lib/agents.ts";
import {
  completeWithFailover,
  hasConfiguredProvider,
  ProviderRequestError,
  withProviderFailover,
} from "../lib/ai-providers.ts";
import { DEFAULT_PROVIDER_DAILY_LIMITS, providerDailyLimits } from "../lib/ai-usage.ts";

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

test("manual provider checks only its own configured usage", async () => {
  const checked = [];
  const requested = [];
  await assert.rejects(
    withProviderFailover(
      "gemini",
      { GEMINI_API_KEY: "gemini-key", GROQ_API_KEY: "groq-key" },
      async provider => {
        requested.push(provider);
        return "unexpected";
      },
      async provider => {
        checked.push(provider);
        return false;
      },
    ),
    error => {
      assert.deepEqual(error.failures.map(failure => failure.reason), ["daily_limit"]);
      return true;
    },
  );
  assert.deepEqual(checked, ["gemini"]);
  assert.deepEqual(requested, []);
});

for (const status of [429, 503]) {
  test(`auto falls back after HTTP ${status}`, async () => {
    const calls = [];
    const result = await withProviderFailover(
      "auto",
      { GEMINI_API_KEY: "gemini-key", GROQ_API_KEY: "groq-key" },
      async provider => {
        calls.push(provider);
        if (provider === "gemini") throw new ProviderRequestError("congested", status);
        return "Groq response";
      },
      async () => true,
    );

    assert.deepEqual(calls, ["gemini", "groq"]);
    assert.equal(result.result, "Groq response");
    assert.equal(result.providerUsed, "groq");
    assert.equal(result.usedFallback, true);
    assert.equal(result.fallbackFrom, "gemini");
  });
}

test("auto skips providers at their app-level daily limit", async () => {
  const checked = [];
  const called = [];
  const result = await withProviderFailover(
    "auto",
    { GEMINI_API_KEY: "gemini-key", GROQ_API_KEY: "groq-key" },
    async provider => {
      called.push(provider);
      return "Groq response";
    },
    async provider => {
      checked.push(provider);
      return provider !== "gemini";
    },
  );
  assert.deepEqual(checked, ["gemini", "groq"]);
  assert.deepEqual(called, ["groq"]);
  assert.equal(result.providerUsed, "groq");
});

test("auto falls back when a provider reports quota exceeded with HTTP 403", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async url => {
    calls.push(String(url));
    if (String(url).includes("generativelanguage.googleapis.com")) {
      return new Response('{"error":{"message":"Quota exceeded"}}', { status: 403 });
    }
    return new Response('{"choices":[{"message":{"content":"Groq response"}}]}', { status: 200 });
  };
  try {
    const result = await completeWithFailover(
      "auto",
      "system",
      "prompt",
      [],
      { GEMINI_API_KEY: "gemini-key", GROQ_API_KEY: "groq-key" },
      async () => true,
    );
    assert.equal(result.providerUsed, "groq");
    assert.equal(result.result.text, "Groq response");
    assert.equal(calls.length, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("provider daily limits have free-tier defaults and support partial JSON overrides", () => {
  assert.deepEqual(providerDailyLimits({}), DEFAULT_PROVIDER_DAILY_LIMITS);
  assert.deepEqual(providerDailyLimits({ AI_DAILY_LIMITS: '{"gemini":0,"groq":12}' }), {
    gemini: 0,
    groq: 12,
    openrouter: 50,
    nvidia: 50,
  });
  assert.throws(
    () => providerDailyLimits({ AI_DAILY_LIMITS: '{"gemini":-1}' }),
    /invalid entry/,
  );
});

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

test("auto falls back after a provider timeout", async () => {
  const result = await withProviderFailover(
    "auto",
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
