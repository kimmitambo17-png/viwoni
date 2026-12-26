import { configurationResponse, session } from "@/lib/server";
import { isAllowedPushEndpoint, resolvePushDeviceType } from "@/lib/push-endpoint";

export const runtime = "nodejs";

async function signedIn(req: Request) {
  const db = await session(req);
  if (!db) return { error: Response.json({ error: "Sign in again." }, { status: 401 }) };
  const token = req.headers.get("authorization")?.match(/^Bearer\s+([^\s]+)$/i)?.[1];
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) return { error: Response.json({ error: "Sign in again." }, { status: 401 }) };
  return { db, user: data.user };
}

export async function POST(req: Request) {
  let auth;
  try {
    auth = await signedIn(req);
  } catch (error) {
    const response = configurationResponse(error);
    if (response) return response;
    throw error;
  }
  if ("error" in auth) return auth.error;

  const body: unknown = await req.json().catch(() => null);
  if (typeof body !== "object" || body === null || !("endpoint" in body) ||
      !("keys" in body) || typeof body.endpoint !== "string" ||
      typeof body.keys !== "object" || body.keys === null ||
      !("p256dh" in body.keys) || !("auth" in body.keys) ||
      typeof body.keys.p256dh !== "string" || typeof body.keys.auth !== "string") {
    return Response.json({ error: "A valid browser push subscription is required." }, { status: 400 });
  }
  const subscription = body as {
    endpoint: string;
    keys: { p256dh: string; auth: string };
    device_label?: unknown;
  };
  if (!isAllowedPushEndpoint(subscription.endpoint) || subscription.endpoint.length > 2048 ||
      subscription.keys.p256dh.length > 256 || subscription.keys.auth.length > 256) {
    return Response.json({ error: "The push subscription is invalid." }, { status: 400 });
  }

  const label = typeof subscription.device_label === "string" ? subscription.device_label.slice(0, 120) : "";
  const deviceType = resolvePushDeviceType(
    "deviceType" in body ? body.deviceType : undefined,
    req.headers.get("user-agent"),
  );
  const { error } = await auth.db.from("push_subscriptions").upsert({
    user_id: auth.user.id,
    endpoint: subscription.endpoint,
    p256dh: subscription.keys.p256dh,
    auth: subscription.keys.auth,
    device_label: label,
    device_type: deviceType,
    last_seen_at: new Date().toISOString(),
  }, { onConflict: "user_id,endpoint" });
  if (error) return Response.json({ error: `Could not save this device: ${error.message}` }, { status: 500 });
  return Response.json({ ok: true });
}

export async function DELETE(req: Request) {
  let auth;
  try {
    auth = await signedIn(req);
  } catch (error) {
    const response = configurationResponse(error);
    if (response) return response;
    throw error;
  }
  if ("error" in auth) return auth.error;

  const body: unknown = await req.json().catch(() => null);
  if (typeof body !== "object" || body === null || !("endpoint" in body) || typeof body.endpoint !== "string") {
    return Response.json({ error: "A push endpoint is required." }, { status: 400 });
  }
  const { error } = await auth.db.from("push_subscriptions")
    .delete()
    .eq("user_id", auth.user.id)
    .eq("endpoint", body.endpoint);
  if (error) return Response.json({ error: `Could not remove this device: ${error.message}` }, { status: 500 });
  return Response.json({ ok: true });
}
