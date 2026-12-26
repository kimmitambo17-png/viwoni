import type { AgentId } from "./agents";
import type { ProviderId } from "./ai-usage";

type Environment = Readonly<Record<string, string | undefined>>;

const PROVIDER_ORDER: readonly ProviderId[] = ["gemini", "groq", "openrouter", "nvidia"];
const API_KEY_ENV: Record<ProviderId, string> = {
  gemini: "GEMINI_API_KEY",
  groq: "GROQ_API_KEY",
  openrouter: "OPENROUTER_API_KEY",
  nvidia: "NVIDIA_API_KEY",
};
const OPENAI_ENDPOINTS: Record<Exclude<ProviderId, "gemini">, string> = {
  groq: "https://api.groq.com/openai/v1/chat/completions",
  openrouter: "https://openrouter.ai/api/v1/chat/completions",
  nvidia: "https://integrate.api.nvidia.com/v1/chat/completions",
};
const OPENAI_MODELS: Record<Exclude<ProviderId, "gemini">, string> = {
  groq: "llama-3.3-70b-versatile",
  openrouter: "meta-llama/llama-3.3-70b-instruct:free",
  nvidia: "meta/llama-3.3-70b-instruct",
};

export type ProviderFailure = {
  provider: ProviderId;
  status?: number;
  reason: "not_configured" | "daily_limit" | "rate_limited" | "request" | "timeout";
};

export class ProviderRequestError extends Error {
  readonly status?: number;
  readonly timedOut: boolean;
  readonly rateLimited: boolean;

  constructor(
    message: string,
    status?: number,
    timedOut = false,
    rateLimited = status === 429,
  ) {
    super(message);
    this.name = "ProviderRequestError";
    this.status = status;
    this.timedOut = timedOut;
    this.rateLimited = rateLimited;
  }
}

export class ProviderRoutingError extends Error {
  readonly failures: ProviderFailure[];

  constructor(failures: ProviderFailure[]) {
    super("No configured AI provider completed the request.");
    this.name = "ProviderRoutingError";
    this.failures = failures;
  }
}

export function providerOrder(preferredProvider: AgentId): ProviderId[] {
  return preferredProvider === "auto"
    ? [...PROVIDER_ORDER]
    : [preferredProvider];
}

export function hasConfiguredProvider(env: Environment = process.env) {
  return PROVIDER_ORDER.some(provider => Boolean(env[API_KEY_ENV[provider]]?.trim()));
}

export async function withProviderFailover<T>(
  preferredProvider: AgentId,
  env: Environment,
  requestProvider: (provider: ProviderId, apiKey: string) => Promise<T>,
  canUseProvider: (provider: ProviderId) => Promise<boolean> = async () => true,
): Promise<{ result: T; providerUsed: ProviderId; usedFallback: boolean; fallbackFrom?: ProviderId }> {
  const order = providerOrder(preferredProvider);
  const failures: ProviderFailure[] = [];

  for (const [index, provider] of order.entries()) {
    const apiKey = env[API_KEY_ENV[provider]]?.trim();
    if (!apiKey) {
      failures.push({ provider, reason: "not_configured" });
      continue;
    }
    if (!await canUseProvider(provider)) {
      failures.push({ provider, reason: "daily_limit" });
      continue;
    }

    try {
      const result = await requestProvider(provider, apiKey);
      const failedBefore = failures.some(failure => failure.reason !== "not_configured") ||
        order.slice(0, index).some(previous => !env[API_KEY_ENV[previous]]?.trim());
      const usedFallback = preferredProvider === "auto"
        ? index > 0
        : provider !== preferredProvider || failedBefore;
      const fallbackFrom = usedFallback
        ? failures[0]?.provider ?? (preferredProvider === "auto" ? order[0] : preferredProvider)
        : undefined;
      return {
        result,
        providerUsed: provider,
        usedFallback,
        ...(fallbackFrom ? { fallbackFrom } : {}),
      };
    } catch (error) {
      const requestError = error instanceof ProviderRequestError ? error : null;
      failures.push({
        provider,
        ...(requestError?.status === undefined ? {} : { status: requestError.status }),
        reason: requestError?.timedOut || (error instanceof Error && error.name === "TimeoutError")
          ? "timeout"
          : requestError?.rateLimited
            ? "rate_limited"
            : "request",
      });

      if (preferredProvider !== "auto") break;
    }
  }

  throw new ProviderRoutingError(failures);
}

type HistoryMessage = { role: "user" | "model"; text: string };
export type ProviderCompletion = { text: string; model: string };

function providerModel(provider: ProviderId, env: Environment) {
  if (provider === "gemini") {
    return env.GEMINI_COPILOT_MODEL?.trim() || env.GEMINI_MODEL?.trim() || "gemini-3.8-flash";
  }
  return OPENAI_MODELS[provider];
}

function compatibleContent(payload: unknown) {
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) return null;
  const choices = (payload as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || choices.length === 0) return null;
  const choice = choices[0];
  if (typeof choice !== "object" || choice === null || Array.isArray(choice)) return null;
  const message = (choice as { message?: unknown }).message;
  if (typeof message !== "object" || message === null || Array.isArray(message)) return null;
  const content = (message as { content?: unknown }).content;
  if (typeof content === "string") return content.trim();
  if (Array.isArray(content)) {
    return content
      .map(part => typeof part === "object" && part !== null && "text" in part
        ? (part as { text?: unknown }).text
        : null)
      .filter((text): text is string => typeof text === "string")
      .join("")
      .trim();
  }
  return null;
}

async function completeProvider(
  provider: ProviderId,
  apiKey: string,
  systemInstruction: string,
  prompt: string,
  history: HistoryMessage[],
  env: Environment,
): Promise<ProviderCompletion> {
  const model = providerModel(provider, env);
  const controller = AbortSignal.timeout(12000);
  let response: Response;

  try {
    if (provider === "gemini") {
      response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: "POST",
          headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
          signal: controller,
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemInstruction }] },
            contents: [
              ...history.map(message => ({ role: message.role, parts: [{ text: message.text }] })),
              { role: "user", parts: [{ text: prompt }] },
            ],
            generationConfig: {
              thinkingConfig: { thinkingLevel: "LOW" },
              responseMimeType: "application/json",
            },
          }),
        },
      );
    } else {
      response = await fetch(OPENAI_ENDPOINTS[provider], {
        method: "POST",
        headers: {
          authorization: `Bearer ${apiKey}`,
          "content-type": "application/json",
        },
        signal: controller,
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: systemInstruction },
            ...history.map(message => ({
              role: message.role === "model" ? "assistant" : "user",
              content: message.text,
            })),
            { role: "user", content: prompt },
          ],
        }),
      });
    }
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    throw new ProviderRequestError("AI provider request failed.", undefined, timedOut);
  }

  if (!response.ok) {
    const errorBody = await response.text();
    const isQuotaFailure = /rate.?limit|quota|resource[_\s-]?exhausted|too[_\s-]?many[_\s-]?requests/i.test(errorBody);
    throw new ProviderRequestError("AI provider rejected the request.", response.status, false, isQuotaFailure);
  }

  const payload: unknown = await response.json().catch(() => null);
  let text: string | null;
  if (provider === "gemini") {
    const data = typeof payload === "object" && payload !== null && !Array.isArray(payload)
      ? payload as { candidates?: unknown }
      : null;
    const candidate = Array.isArray(data?.candidates) ? data.candidates[0] : null;
    const content = typeof candidate === "object" && candidate !== null && !Array.isArray(candidate)
      ? (candidate as { content?: unknown }).content
      : null;
    const parts = typeof content === "object" && content !== null && !Array.isArray(content)
      ? (content as { parts?: unknown }).parts
      : null;
    text = Array.isArray(parts)
      ? parts.map(part => typeof part === "object" && part !== null && "text" in part
        ? (part as { text?: unknown }).text
        : null).filter((partText): partText is string => typeof partText === "string").join("").trim()
      : null;
  } else {
    text = compatibleContent(payload);
  }

  if (!text) throw new ProviderRequestError("AI provider returned no answer text.", 502);
  return { text, model };
}

export function completeWithFailover(
  preferredProvider: AgentId,
  systemInstruction: string,
  prompt: string,
  history: HistoryMessage[],
  env: Environment = process.env,
  canUseProvider?: (provider: ProviderId) => Promise<boolean>,
) {
  return withProviderFailover(
    preferredProvider,
    env,
    (provider, apiKey) => completeProvider(provider, apiKey, systemInstruction, prompt, history, env),
    canUseProvider,
  );
}
