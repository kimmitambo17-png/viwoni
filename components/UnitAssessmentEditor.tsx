"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { AssessmentCategory } from "@/lib/db";
import MatrixBadge from "@/components/ui/MatrixBadge";
import ThemedButton from "@/components/ui/ThemedButton";
import ThemedInput from "@/components/ui/ThemedInput";
import ThemedTextarea from "@/components/ui/ThemedTextarea";

export type AssessmentDraft = {
  id?: string;
  title: string;
  category: AssessmentCategory;
  max_score: number;
  weight: number;
  due_date: string | null;
  notes: string;
  order_index: number;
};

const categories: Array<{ value: AssessmentCategory; label: string }> = [
  { value: "cat", label: "CAT" },
  { value: "assignment", label: "Assignment" },
  { value: "project", label: "Project" },
  { value: "lab", label: "Lab" },
  { value: "exam", label: "Exam" },
];

const categoryDefaults: Record<AssessmentCategory, number> = {
  cat: 30,
  assignment: 30,
  project: 30,
  lab: 30,
  exam: 100,
};

const presets: Array<{ name: string; rows: Array<[string, AssessmentCategory, number]> }> = [
  { name: "30/70 Split", rows: [["CAT 1", "cat", 30], ["Main Exam", "exam", 70]] },
  { name: "CAT 1 + CAT 2 + Exam", rows: [["CAT 1", "cat", 15], ["CAT 2", "cat", 15], ["Main Exam", "exam", 70]] },
  { name: "Lab + Quiz", rows: [["Lab", "lab", 15], ["Quiz", "assignment", 15]] },
];

function fromPreset(rows: Array<[string, AssessmentCategory, number]>): AssessmentDraft[] {
  return rows.map(([title, category, weight], order_index) => ({
    title,
    category,
    max_score: categoryDefaults[category],
    weight,
    due_date: null,
    notes: "",
    order_index,
  }));
}

function dateTimeLocal(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function UnitAssessmentEditor({
  assessments,
  onChange,
}: {
  assessments: AssessmentDraft[];
  onChange: (assessments: AssessmentDraft[]) => void;
}) {
  const [quickTitle, setQuickTitle] = useState("");
  const [quickCategory, setQuickCategory] = useState<AssessmentCategory>("cat");
  const [quickScore, setQuickScore] = useState(30);
  const [quickWeight, setQuickWeight] = useState(0);
  const [deleted, setDeleted] = useState<{ item: AssessmentDraft; index: number } | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const totalWeight = assessments.reduce((sum, item) => sum + (Number(item.weight) || 0), 0);
  const valid = Math.abs(totalWeight - 100) < 0.01;
  const allocated = Math.max(0, totalWeight);

  useEffect(() => () => {
    if (undoTimer.current) clearTimeout(undoTimer.current);
  }, []);

  function update(index: number, patch: Partial<AssessmentDraft>) {
    onChange(assessments.map((item, current) => current === index ? { ...item, ...patch } : item));
  }

  function applyPreset(rows: Array<[string, AssessmentCategory, number]>) {
    const next = fromPreset(rows).map(item => {
      const existing = assessments.find(saved => saved.category === item.category && saved.title.trim().toLowerCase() === item.title.toLowerCase());
      return existing ? { ...item, id: existing.id, due_date: existing.due_date, notes: existing.notes } : item;
    });
    onChange(next);
  }

  function addAssessment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = quickTitle.trim();
    if (!title || !Number.isFinite(quickScore) || quickScore <= 0 || !Number.isFinite(quickWeight) || quickWeight < 0 || quickWeight > 100) return;
    onChange([...assessments, {
      title,
      category: quickCategory,
      max_score: quickScore,
      weight: quickWeight,
      due_date: null,
      notes: "",
      order_index: assessments.length,
    }]);
    setQuickTitle("");
    setQuickWeight(0);
  }

  function removeAssessment(index: number) {
    if (undoTimer.current) clearTimeout(undoTimer.current);
    setDeleted({ item: assessments[index], index });
    onChange(assessments
      .filter((_, current) => current !== index)
      .map((assessment, order_index) => ({ ...assessment, order_index })));
    undoTimer.current = setTimeout(() => setDeleted(null), 6000);
  }

  function undoRemove() {
    if (!deleted) return;
    if (undoTimer.current) clearTimeout(undoTimer.current);
    const next = [...assessments];
    next.splice(deleted.index, 0, deleted.item);
    onChange(next.map((assessment, order_index) => ({ ...assessment, order_index })));
    setDeleted(null);
  }

  return (
    <div className="assessment-editor">
      <div className="assessment-editor-heading">
        <div>
          <span className="assessment-section-label">WEIGHT BUDGET</span>
          <MatrixBadge dot tone={valid ? "success" : "warning"} role="status" aria-live="polite">
            {valid ? "100% allocated" : `${Number(totalWeight.toFixed(2))}% allocated`}
          </MatrixBadge>
        </div>
        <div className="assessment-budget" role="meter" aria-label="Assessment weight allocated"
          aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, allocated)}
          aria-valuetext={valid ? "100% allocated" : `${Number(totalWeight.toFixed(2))}% allocated`}>
          <span className={totalWeight > 100 ? "is-over" : ""} style={{ width: `${Math.min(100, allocated)}%` }} />
        </div>
      </div>

      <div className="assessment-presets" aria-label="Assessment presets">
        {presets.map(preset => <ThemedButton key={preset.name} type="button" variant="ghost"
          onClick={() => applyPreset(preset.rows)}>{preset.name}</ThemedButton>)}
      </div>

      <form className="assessment-quick-add" onSubmit={addAssessment}>
        <ThemedInput aria-label="Assessment title" placeholder="Add an assessment…" value={quickTitle}
          onChange={event => setQuickTitle(event.currentTarget.value)} required />
        <select aria-label="Assessment category" className="assessment-category-select" value={quickCategory}
          onChange={event => {
            const category = event.currentTarget.value as AssessmentCategory;
            setQuickCategory(category);
            setQuickScore(categoryDefaults[category]);
          }}>
          {categories.map(category => <option key={category.value} value={category.value}>{category.label}</option>)}
        </select>
        <label className="assessment-quick-number">Max points
          <ThemedInput aria-label="Max points" type="number" min="0.01" step="any" value={quickScore}
            onChange={event => setQuickScore(Number(event.currentTarget.value))} required />
        </label>
        <label className="assessment-quick-number">Weight %
          <ThemedInput aria-label="Weight percent" type="number" min="0" max="100" step="any" value={quickWeight}
            onChange={event => setQuickWeight(Number(event.currentTarget.value))} required />
        </label>
        <ThemedButton type="submit" variant="primary">Add</ThemedButton>
      </form>

      <div className="assessment-table-scroll">
        <div className="assessment-table" role="table" aria-label="Unit assessments">
          <div className="assessment-table-header" role="row">
            <span role="columnheader">Assessment</span>
            <span role="columnheader">Category</span>
            <span role="columnheader">Max points</span>
            <span role="columnheader">Weight</span>
            <span role="columnheader">Details</span>
          </div>
          {assessments.map((item, index) => (
            <div className="assessment-table-row" role="row" key={item.id ?? `new-${index}`}>
              <div role="cell">
                <ThemedInput aria-label={`Assessment ${index + 1} title`} value={item.title} required
                  onChange={event => update(index, { title: event.currentTarget.value })} />
              </div>
              <div className="assessment-category-pills" role="cell">
                <div role="group" aria-label={`Category for ${item.title || `assessment ${index + 1}`}`}>
                  {categories.map(category => <button key={category.value} type="button"
                    className={`assessment-category-pill${item.category === category.value ? " active" : ""}`}
                    aria-pressed={item.category === category.value}
                    onClick={() => update(index, { category: category.value })}>{category.label}</button>)}
                </div>
              </div>
              <div className="assessment-stepper" role="cell">
                <ThemedButton aria-label={`Decrease ${item.title} max points`} className="assessment-step-button" type="button" variant="icon"
                  onClick={() => update(index, { max_score: Math.max(0.01, Number(item.max_score) - 1) })}>−</ThemedButton>
                <ThemedInput aria-label={`Max points for ${item.title}`} type="number" min="0.01" step="any" value={item.max_score}
                  onChange={event => update(index, { max_score: Number(event.currentTarget.value) })} />
                <ThemedButton aria-label={`Increase ${item.title} max points`} className="assessment-step-button" type="button" variant="icon"
                  onClick={() => update(index, { max_score: Number(item.max_score) + 1 })}>+</ThemedButton>
              </div>
              <div className="assessment-stepper" role="cell">
                <ThemedButton aria-label={`Decrease ${item.title} weight`} className="assessment-step-button" type="button" variant="icon"
                  onClick={() => update(index, { weight: Math.max(0, Number(item.weight) - 1) })}>−</ThemedButton>
                <ThemedInput aria-label={`Weight percent for ${item.title}`} type="number" min="0" max="100" step="any" value={item.weight}
                  onChange={event => update(index, { weight: Number(event.currentTarget.value) })} />
                <ThemedButton aria-label={`Increase ${item.title} weight`} className="assessment-step-button" type="button" variant="icon"
                  onClick={() => update(index, { weight: Math.min(100, Number(item.weight) + 1) })}>+</ThemedButton>
              </div>
              <div role="cell">
                <details className="assessment-details">
                  <summary>{item.due_date ? new Date(item.due_date).toLocaleDateString() : "Details"}</summary>
                  <div className="assessment-detail-popover">
                    <label>Due date and time
                      <ThemedInput type="datetime-local" value={dateTimeLocal(item.due_date)}
                        onChange={event => update(index, { due_date: event.currentTarget.value ? new Date(event.currentTarget.value).toISOString() : null })} />
                    </label>
                    <label>Notes
                      <ThemedTextarea rows={3} value={item.notes}
                        onChange={event => update(index, { notes: event.currentTarget.value })}
                        placeholder="Optional details…" />
                    </label>
                    <ThemedButton type="button" variant="ghost" onClick={() => removeAssessment(index)}>Remove</ThemedButton>
                  </div>
                </details>
              </div>
            </div>
          ))}
          {!assessments.length && <p className="assessment-empty">Start with a preset or add your first assessment above.</p>}
        </div>
      </div>

      {totalWeight !== 100 && <p className="assessment-budget-note" role="status">
        {totalWeight < 100 ? `${Number((100 - totalWeight).toFixed(2))}% still unallocated.` : `${Number((totalWeight - 100).toFixed(2))}% over the 100% budget.`}
        {" "}Drafts can still be saved.
      </p>}

      {deleted && <div className="assessment-undo-toast" role="status">
        <span>“{deleted.item.title || "Assessment"}” removed</span>
        <ThemedButton type="button" variant="ghost" onClick={undoRemove}>Undo</ThemedButton>
      </div>}
    </div>
  );
}
