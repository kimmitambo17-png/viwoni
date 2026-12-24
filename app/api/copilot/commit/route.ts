import { CommitBody, CommitResult, prepare } from "../../../../lib/actions";
import { configurationResponse, loadData, session } from "../../../../lib/server";
const fail = (error: string, status: number, extra = {}) => Response.json({ error, ...extra }, { status });

export async function POST(req: Request) {
  let db;
  try {
    db = await session(req);
  } catch (error) {
    const response = configurationResponse(error);
    if (response) return response;
    throw error;
  }
  if (!db) return fail("Sign in again.", 401);
  const body = CommitBody.safeParse(await req.json().catch(() => null));
  if (!body.success) return fail("That action is not valid.", 400);
  const b = body.data;
  try {
    if ("undo" in b) {
      const { error } = await db.rpc("copilot_undo", { p_id: b.id });
      return error ? fail(error.message, 409) : Response.json({ ok: true });
    }
    const { plan, lines } = prepare(b.action, await loadData(db));
    if (lines.join("\n") !== b.lines.join("\n")) return fail("Your records changed. Check the new preview.", 409, { lines });
    const { data, error } = await db.rpc("copilot_commit", { p_id: b.id, p_type: b.action.type, p: plan });
    if (error) return fail(error.message, 409);
    const committed = CommitResult.safeParse(data);
    if (!committed.success) {
      return fail("Commit status could not be confirmed. Check your records and apply migration 008 before retrying.", 502);
    }
    return Response.json({ ok: true, ...committed.data });
  } catch (e) {
    return fail((e as Error).message, 422);
  }
}
