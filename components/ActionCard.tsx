"use client";
import { useState } from "react";
import { db } from "@/lib/db";
import { notifyDataChanged } from "@/lib/data-refresh";
import type { Action } from "@/lib/actions";
import { unitAssessmentPreviewLines, type UnitAssessmentAction } from "@/lib/action-preview";
import type { AssessmentCategory } from "@/lib/db";

export type Preview = { action: Action; lines: string[] };

const assessmentCategories: Array<{ value: AssessmentCategory; label: string }> = [
  { value: "cat", label: "CAT" },
  { value: "assignment", label: "Assignment" },
  { value: "project", label: "Project" },
  { value: "lab", label: "Lab" },
  { value: "exam", label: "Exam" },
];

export default function ActionCard({ preview, onClose, onCommitted }: { preview: Preview; onClose: () => void; onCommitted?: (preview: Preview) => void }) {
  const [id] = useState(() => crypto.randomUUID());
  const [action, setAction] = useState(preview.action);
  const [lines, setLines] = useState(preview.lines);
  const [state, setState] = useState<"ready" | "busy" | "saved" | "undone">("ready");
  const [error, setError] = useState("");
  const assessmentAction = action.type === "configure_unit_assessments" ? action : undefined;
  const weightTotal = assessmentAction?.assessments.reduce((sum, item) => sum + item.weight, 0) ?? 0;
  const duplicateTitles = assessmentAction !== undefined &&
    new Set(assessmentAction.assessments.map(item => item.title.trim().toLowerCase().replace(/[^a-z0-9]/g, ""))).size !== assessmentAction.assessments.length;
  const invalidAssessment = assessmentAction?.assessments.some(item =>
    !item.title.trim() || !Number.isFinite(item.maxScore) || item.maxScore <= 0 || item.maxScore > 1000 ||
    !Number.isFinite(item.weight) || item.weight < 0 || item.weight > 100) ?? false;
  const weightMismatch = assessmentAction !== undefined && Math.abs(weightTotal - 100) >= 0.01;

  function updateAssessment(index: number, patch: Partial<UnitAssessmentAction["assessments"][number]>) {
    if (action.type !== "configure_unit_assessments") return;
    const nextAction = {
      ...action,
      assessments: action.assessments.map((item, current) => current === index ? { ...item, ...patch } : item),
    };
    const existingLine = lines.find(line => line.startsWith("Existing structure: ")) ?? "Existing structure: empty";
    setAction(nextAction);
    setLines(unitAssessmentPreviewLines(nextAction.unit, existingLine, nextAction.assessments));
  }

  async function send(body: object, next: "saved" | "undone") {
    const before = state;
    setState("busy");
    try {
      const token = (await db.auth.getSession()).data.session?.access_token;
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
        if (next === "saved") onCommitted?.({ action, lines });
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
      {lines.filter(line => !assessmentAction || !line.startsWith("Total weight: ")).map((l, i) => <p key={i}>{l}</p>)}
      {assessmentAction && (
        <div className="action-assessment-editor" aria-label="Review assessment values">
          {assessmentAction.assessments.map((item, index) => (
            <div className="action-assessment-row" key={`${item.title}-${index}`}>
              <label>Assessment
                <input aria-label={`Assessment ${index + 1} title`} disabled={state !== "ready"} required
                  value={item.title} onChange={event => updateAssessment(index, { title: event.currentTarget.value })} />
              </label>
              <label>Category
                <select aria-label={`Assessment ${index + 1} category`} disabled={state !== "ready"} value={item.category}
                  onChange={event => updateAssessment(index, { category: event.currentTarget.value as AssessmentCategory })}>
                  {assessmentCategories.map(category => <option key={category.value} value={category.value}>{category.label}</option>)}
                </select>
              </label>
              <label>Max points
                <input aria-label={`Assessment ${index + 1} max points`} disabled={state !== "ready"} min="0.01" required step="any"
                  type="number" value={item.maxScore}
                  onChange={event => updateAssessment(index, { maxScore: Number(event.currentTarget.value) || 0 })} />
              </label>
              <label>Weight %
                <input aria-label={`Assessment ${index + 1} weight percent`} disabled={state !== "ready"} max="100" min="0" required step="any"
                  type="number" value={item.weight}
                  onChange={event => updateAssessment(index, { weight: Number(event.currentTarget.value) || 0 })} />
              </label>
            </div>
          ))}
        </div>
      )}
      {assessmentAction && (
        <p className={weightMismatch ? "action-card-warning" : "action-card-weight-total"} role={weightMismatch ? "status" : "note"}>
          Assessment weights total {Number(weightTotal.toFixed(2))}%.{weightMismatch ? " This is not 100%; review the allocation before saving." : " Fully allocated."}
        </p>
      )}
      {invalidAssessment && <p className="action-card-warning" role="alert">Each assessment needs a title, max points above 0 and at most 1000, and a weight from 0% to 100%.</p>}
      {duplicateTitles && <p className="action-card-warning" role="alert">Assessment titles must be unique.</p>}
      {error && <p className="text-red-400 guard-message" role="alert">{error}</p>}
      <div className="mt-2 flex gap-2">
        {(state === "ready" || state === "busy") && <>
          <button type="button" disabled={state === "busy" || duplicateTitles || invalidAssessment} onClick={() => send({ id, action, lines }, "saved")}>Confirm &amp; Save</button>
          <button type="button" disabled={state === "busy"} onClick={onClose}>Cancel</button>
        </>}
        {state === "saved" && <button type="button" onClick={() => send({ id, undo: true }, "undone")}>Undo</button>}
      </div>
    </div>
  );
}
