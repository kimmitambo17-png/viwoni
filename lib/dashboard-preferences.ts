import { db } from "@/lib/db";

export type UserConfig = Record<string, unknown>;

const PENDING_KEY = "viwoni_pending_preferences";
let writeQueue: Promise<void> = Promise.resolve();

function emitSync(status: "synced" | "pending" | "error", message = "") {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("viwoni:preferences-sync", { detail: { status, message } }));
  }
}

function readPending(): Record<string, UserConfig> {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(PENDING_KEY) ?? "{}");
    if (saved && typeof saved === "object" && !Array.isArray(saved)) return saved as Record<string, UserConfig>;
  } catch {
    emitSync("error", "Saved preference changes could not be read.");
  }
  return {};
}

export async function readUserConfig(): Promise<UserConfig | null> {
  try {
    const { data: { session }, error: sessionError } = await db.auth.getSession();
    if (sessionError) throw sessionError;
    if (!session?.user.id) return null;

    const { data, error } = await db
      .from("user_preferences")
      .select("config")
      .eq("user_id", session.user.id)
      .maybeSingle();
    if (error) throw error;
    const saved = data?.config && typeof data.config === "object" && !Array.isArray(data.config)
      ? data.config as UserConfig
      : {};
    const pending = readPending();
    return { ...saved, ...pending.anonymous, ...pending[session.user.id] };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Account preference read failed.";
    emitSync("error", message);
    throw error;
  }
}

async function flushPendingPreferences(): Promise<void> {
  const { data: { session }, error: sessionError } = await db.auth.getSession();
  if (sessionError) throw sessionError;
  const userId = session?.user.id;
  if (!userId) throw new Error("Sign in to sync dashboard preferences.");

  const pendingByUser = readPending();
  const anonymousPatch = pendingByUser.anonymous ?? {};
  const userPatch = pendingByUser[userId] ?? {};
  const patch = { ...anonymousPatch, ...userPatch };
  if (!patch || !Object.keys(patch).length) {
    emitSync("synced");
    return;
  }

  const { data, error: readError } = await db
    .from("user_preferences")
    .select("config")
    .eq("user_id", userId)
    .maybeSingle();
  if (readError) throw readError;

  const current = data?.config && typeof data.config === "object" && !Array.isArray(data.config)
    ? data.config as UserConfig
    : {};
  const { error: saveError } = await db.from("user_preferences").upsert({
    user_id: userId,
    config: { ...current, ...patch },
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" });
  if (saveError) throw saveError;

  const latest = readPending();
  for (const key of ["anonymous", userId]) {
    const remaining = { ...latest[key] };
    const snapshot = key === "anonymous" ? anonymousPatch : userPatch;
    for (const [name, value] of Object.entries(snapshot)) {
      if (JSON.stringify(remaining[name]) === JSON.stringify(value)) delete remaining[name];
    }
    if (Object.keys(remaining).length) latest[key] = remaining;
    else delete latest[key];
  }
  try {
    window.localStorage.setItem(PENDING_KEY, JSON.stringify(latest));
  } catch (error) {
    emitSync("error", "Preferences synced, but this browser could not clear its retry queue.");
    throw error;
  }
  const stillPending = Object.keys(latest).length > 0;
  emitSync(stillPending ? "pending" : "synced");
  if (stillPending) await flushPendingPreferences();
}

function serializeFlush(): Promise<void> {
  const next = writeQueue.then(flushPendingPreferences, flushPendingPreferences);
  writeQueue = next.catch(() => undefined);
  return next;
}

export async function saveUserConfig(patch: UserConfig): Promise<void> {
  let userId = "anonymous";
  try {
    const { data: { session }, error } = await db.auth.getSession();
    if (error) throw error;
    userId = session?.user.id ?? "anonymous";
  } catch {
    emitSync("pending", "Preference queued until account sync is available.");
  }
  const pending = readPending();
  pending[userId] = { ...pending[userId], ...patch };
  try {
    window.localStorage.setItem(PENDING_KEY, JSON.stringify(pending));
  } catch {
    emitSync("error", "Preferences changed, but this browser could not save the retry queue.");
    throw new Error("Preference changes could not be queued for sync.");
  }
  emitSync("pending");
  if (userId === "anonymous") {
    const error = new Error("Preference saved on this device. Sign in to sync it to your account.");
    emitSync("error", error.message);
    throw error;
  }
  return serializeFlush().catch(error => {
    const message = error instanceof Error ? error.message : "Account preference sync failed.";
    emitSync("error", message);
    throw error;
  });
}

export function retryUserConfigSync(): Promise<void> {
  return serializeFlush().then(async () => {
    await readUserConfig();
    emitSync("synced");
  }).catch(error => {
    const message = error instanceof Error ? error.message : "Account preference sync failed.";
    emitSync("error", message);
    throw error;
  });
}
