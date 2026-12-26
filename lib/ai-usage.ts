import type { SupabaseClient } from "@supabase/supabase-js";
import type { AgentId } from "./agents";

export type ProviderId = Exclude<AgentId, "auto">;
export type ProviderDailyLimits = Record<ProviderId, number>;
type Environment = Readonly<Record<string, string | undefined>>;

export const DEFAULT_PROVIDER_DAILY_LIMITS: ProviderDailyLimits = {
  gemini: 50,
  groq: 50,
  openrouter: 50,
  nvidia: 50,
};

export class AiUsageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiUsageError";
  }
}

export function providerDailyLimits(env: Environment = process.env): ProviderDailyLimits {
  const configured = env.AI_DAILY_LIMITS?.trim();
  if (!configured) return { ...DEFAULT_PROVIDER_DAILY_LIMITS };

  let overrides: unknown;
  try {
    overrides = JSON.parse(configured);
  } catch {
    throw new AiUsageError("AI_DAILY_LIMITS must be a JSON object of provider daily limits.");
  }
  if (typeof overrides !== "object" || overrides === null || Array.isArray(overrides)) {
    throw new AiUsageError("AI_DAILY_LIMITS must be a JSON object of provider daily limits.");
  }

  const limits = { ...DEFAULT_PROVIDER_DAILY_LIMITS };
  for (const [provider, limit] of Object.entries(overrides)) {
    if (!Object.hasOwn(limits, provider) || typeof limit !== "number" || !Number.isSafeInteger(limit) || limit < 0) {
      throw new AiUsageError(`AI_DAILY_LIMITS contains an invalid entry for "${provider}".`);
    }
    limits[provider as ProviderId] = limit;
  }
  return limits;
}

export async function consumeProviderUsage(
  client: SupabaseClient,
  provider: ProviderId,
  limits: ProviderDailyLimits,
): Promise<boolean> {
  if (limits[provider] === 0) return false;
  const { data, error } = await client.rpc("use_ai_provider", {
    p_provider: provider,
    p_daily_limit: limits[provider],
  });
  if (error) throw new AiUsageError("AI usage check failed.");
  return data === true;
}
