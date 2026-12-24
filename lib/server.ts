import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { today } from "./ai";
import type { Data } from "./actions";

const requiredEnvironmentVariables = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
] as const;

export class ServerConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ServerConfigurationError";
  }
}

export function configurationResponse(error: unknown) {
  if (!(error instanceof ServerConfigurationError)) return null;
  return Response.json({
    error: error.message,
    details: { requiredEnvironmentVariables },
  }, { status: 503 });
}

// A client that acts as the verified caller, so RLS decides what it can touch.
export async function session(req: Request) {
  const authorization = req.headers.get("authorization");
  const token = authorization?.match(/^Bearer\s+([^\s]+)$/i)?.[1];
  if (!token) return null;

  const url = process.env[requiredEnvironmentVariables[0]]?.trim();
  const key = process.env[requiredEnvironmentVariables[1]]?.trim();
  if (!url || !key) {
    throw new ServerConfigurationError(
      `Supabase is not configured. Set ${requiredEnvironmentVariables.join(" and ")}.`,
    );
  }
  try {
    const parsedUrl = new URL(url);
    if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") throw new Error();
  } catch {
    throw new ServerConfigurationError("NEXT_PUBLIC_SUPABASE_URL must be a valid HTTP(S) URL.");
  }

  const db = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  try {
    const { data, error } = await db.auth.getUser(token);
    return error || !data.user ? null : db;
  } catch {
    return null;
  }
}

export async function loadData(db: SupabaseClient): Promise<Data> {
  const [u, g] = await Promise.all([db.from("units").select("id, code, name, cats, assessments(*)"), db.from("goals").select("id, name, saved")]);
  if (u.error || g.error) throw new Error("Could not read your records.");
  return { units: u.data, goals: g.data.map(x => ({ ...x, saved: Number(x.saved) })), today: today() };
}
