import { db } from "@/lib/db";

export type UserConfig = Record<string, unknown>;

export async function readUserConfig(): Promise<UserConfig | null> {
  const { data: { user }, error: authError } = await db.auth.getUser();
  if (authError) throw authError;
  if (!user) return null;

  const { data, error } = await db
    .from("user_preferences")
    .select("config")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw error;
  return data?.config && typeof data.config === "object"
    ? data.config as UserConfig
    : {};
}

export async function saveUserConfig(patch: UserConfig): Promise<void> {
  const { data: { user }, error: authError } = await db.auth.getUser();
  if (authError) throw authError;
  if (!user) throw new Error("Sign in to sync dashboard preferences.");

  const current = await readUserConfig();
  const { error } = await db.from("user_preferences").upsert({
    user_id: user.id,
    config: { ...current, ...patch },
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
}
