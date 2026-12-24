"use client";
import { useState } from "react";
import { getDb } from "@/lib/db";
import { notifyDataChanged } from "@/lib/data-refresh";
import type { Action } from "@/lib/actions";

export type Preview = { action: Action; lines: string[] };

export default function ActionCard({ preview, onClose, onCommitted }: { preview: Preview; onClose: () => void; onCommitted?: (preview: Preview) => void }) {
  const [id] = useState(() => crypto.randomUUID());
  const [lines, setLines] = useState(preview.lines);
  const [state, setState] = useState<"ready" | "busy" | "saved" | "undone">("ready");
  const [error, setError] = useState("");

  async function send(body: object, next: "saved" | "undone") {
    const before = state;
    setState("busy");
    try {
      const token = (await getDb().auth.getSession()).data.session?.access_token;
      if (!token) {
        setError("Your sign-in session is unavailable. Sign in again.");
        setState(before);
        return;
      }
      const r = await fetch("/api/copilot/commit", { method: "POST", headers: { Authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json();
      setError(j.error ?? "");
      if (j.lines) setLines(j.lines);
      setState(r.ok ? next : before);
      if (r.ok) {
        notifyDataChanged();
        if (next === "saved") onCommitted?.(preview);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "No reply. Check your records before trying again.");
      setState(before);
    }
  }

  return (
    <div className="card mt-2 max-h-60 overflow-auto text-sm">
      <b className="action-card-status" data-state={state}>
        <span className="glyph-strip" aria-hidden="true">{Array.from({ length: 8 }, (_, i) => <i key={i} />)}</span>
        {state === "saved" ? "Saved" : state === "undone" ? "Undone" : state === "busy" ? "Committing" : "Check before saving"}
      </b>
      {lines.map((l, i) => <p key={i}>{l}</p>)}
      {error && <p className="text-red-400 guard-message" role="alert">{error}</p>}
      <div className="mt-2 flex gap-2">
        {(state === "ready" || state === "busy") && <>
          <button type="button" disabled={state === "busy"} onClick={() => send({ id, action: preview.action, lines }, "saved")}>Confirm &amp; Save</button>
          <button type="button" disabled={state === "busy"} onClick={onClose}>Cancel</button>
        </>}
        {state === "saved" && <button type="button" onClick={() => send({ id, undo: true }, "undone")}>Undo</button>}
      </div>
    </div>
  );
}
