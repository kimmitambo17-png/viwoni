import { isAllowedPushEndpoint } from "@/lib/push-endpoint";
import { configurationResponse, session } from "@/lib/server";

export const runtime = "nodejs";

export async function POST(req: Request) {
  let db;
  try {
    db = await session(req);
  } catch (error) {
    const response = configurationResponse(error);
    if (response) return response;
    throw error;
  }
  if (!db) return Response.json({ error: "Sign in again." }, { status: 401 });
  const token = req.headers.get("authorization")?.match(/^Bearer\s+([^\s]+)$/i)?.[1];
  const { data, error: userError } = await db.auth.getUser(token);
  if (userError || !data.user) return Response.json({ error: "Sign in again." }, { status: 401 });

  const body: unknown = await req.json().catch(() => null);
  if (typeof body !== "object" || body === null || !("endpoint" in body) ||
      typeof body.endpoint !== "string" || !isAllowedPushEndpoint(body.endpoint)) {
    return Response.json({ error: "A valid push endpoint is required." }, { status: 400 });
  }

  const lastSeenAt = new Date().toISOString();
  const { data: subscription, error } = await db.from("push_subscriptions")
    .update({ last_seen_at: lastSeenAt })
    .eq("user_id", data.user.id)
    .eq("endpoint", body.endpoint)
    .select("id")
    .maybeSingle();
  if (error) return Response.json({ error: `Could not update device presence: ${error.message}` }, { status: 500 });
  if (!subscription) return Response.json({ error: "This device is not subscribed." }, { status: 404 });
  return Response.json({ ok: true, last_seen_at: lastSeenAt });
}
