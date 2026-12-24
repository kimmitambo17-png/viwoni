import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { spawn } from "node:child_process";
import net from "node:net";
import { setTimeout as delay } from "node:timers/promises";

let server;
let baseUrl;
let output = "";

async function availablePort() {
  const listener = net.createServer();
  await new Promise((resolve, reject) => {
    listener.once("error", reject);
    listener.listen(0, "127.0.0.1", resolve);
  });
  const { port } = listener.address();
  await new Promise((resolve, reject) => listener.close(error => error ? reject(error) : resolve()));
  return port;
}

before(async () => {
  const port = await availablePort();
  baseUrl = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(port)], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:1",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "local-test-publishable-key",
      GEMINI_API_KEY: "",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  server.stdout.setEncoding("utf8").on("data", chunk => { output += chunk; });
  server.stderr.setEncoding("utf8").on("data", chunk => { output += chunk; });

  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) throw new Error(`Local Next.js server exited early:\n${output.slice(-2000)}`);
    try {
      const response = await fetch(`${baseUrl}/api/copilot`, { method: "POST" });
      if (response.status === 401) return;
    } catch {}
    await delay(200);
  }
  throw new Error(`Local Next.js server did not become ready:\n${output.slice(-2000)}`);
});

after(async () => {
  if (!server || server.exitCode !== null) return;
  server.kill();
  await new Promise(resolve => server.once("exit", resolve));
});

test("invalid Supabase configuration returns an actionable JSON 503", async () => {
  const port = await availablePort();
  const unconfigured = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(port)], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      NEXT_PUBLIC_SUPABASE_URL: "not-a-valid-supabase-url",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "local-test-publishable-key",
      GEMINI_API_KEY: "",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let logs = "";
  unconfigured.stdout.setEncoding("utf8").on("data", chunk => { logs += chunk; });
  unconfigured.stderr.setEncoding("utf8").on("data", chunk => { logs += chunk; });
  try {
    const url = `http://127.0.0.1:${port}/api/copilot`;
    const deadline = Date.now() + 20000;
    while (Date.now() < deadline) {
      if (unconfigured.exitCode !== null) throw new Error(`Local Next.js server exited early:\n${logs.slice(-2000)}`);
      try {
        const ready = await fetch(url, { method: "POST" });
        if (ready.status === 401) break;
      } catch {}
      await delay(200);
    }
    const response = await fetch(url, {
      method: "POST",
      headers: { authorization: "Bearer syntactically-valid-test-token" },
      body: "{}",
    });
    assert.equal(response.status, 503);
    assert.match(response.headers.get("content-type") ?? "", /application\/json/);
    const result = await response.json();
    assert.match(result.error, /NEXT_PUBLIC_SUPABASE_URL must be a valid HTTP\(S\) URL/);
    assert.deepEqual(result.details.requiredEnvironmentVariables, [
      "NEXT_PUBLIC_SUPABASE_URL",
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    ]);
  } finally {
    if (unconfigured.exitCode === null) {
      unconfigured.kill();
      await new Promise(resolve => unconfigured.once("exit", resolve));
    }
  }
});

for (const endpoint of ["/api/copilot", "/api/copilot/commit"]) {
  test(`${endpoint} returns JSON 401 for missing and malformed auth`, async () => {
    for (const authorization of [undefined, "Bearer", "Bearer two tokens"]) {
      const response = await fetch(`${baseUrl}${endpoint}`, {
        method: "POST",
        headers: authorization ? { authorization } : {},
        body: "{}",
      });
      assert.equal(response.status, 401);
      assert.match(response.headers.get("content-type") ?? "", /application\/json/);
      assert.equal((await response.json()).error, "Sign in again.");
    }
  });

  test(`${endpoint} returns JSON 401 for an invalid token`, async () => {
    const response = await fetch(`${baseUrl}${endpoint}`, {
      method: "POST",
      headers: { authorization: "Bearer not-a-real-jwt" },
      body: "{}",
    });
    assert.equal(response.status, 401);
    assert.match(response.headers.get("content-type") ?? "", /application\/json/);
    assert.equal((await response.json()).error, "Sign in again.");
  });
}
