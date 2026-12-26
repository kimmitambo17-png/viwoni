import { configurationResponse, session } from "@/lib/server";
import { sendPushToUser } from "@/lib/push-server";
import { isAllowedPushEndpoint } from "@/lib/push-endpoint";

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
    return Response.json({ error: "The current device's push endpoint is required." }, { status: 400 });
  }

  try {
    const result = await sendPushToUser(db, data.user.id, {
      title: "Viwoni test notification",
      body: "Web Push is ready on this device.",
      url: "/academics/timetable",
    }, { endpoint: body.endpoint });
    if (!result.sent) {
      return Response.json({
        error: result.failures[0] ?? "No active push devices are registered.",
        expired: result.expired,
      }, { status: result.failures.length ? 502 : 409 });
    }
    return Response.json({
      ok: true,
      sent: result.sent,
      expired: result.expired,
      ...(result.failures.length ? { warning: `Some devices could not be reached (${result.failures.length}).` } : {}),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not send the test notification.";
    return Response.json({ error: message }, { status: 503 });
  }
}
