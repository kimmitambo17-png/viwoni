"use client";
import type { AssessmentCategory } from "@/lib/db";
import MatrixBadge from "@/components/ui/MatrixBadge";
import ThemedButton from "@/components/ui/ThemedButton";
import ThemedInput from "@/components/ui/ThemedInput";
import ThemedSelect from "@/components/ui/ThemedSelect";

export type AssessmentDraft = {
  id?: string;
  title: string;
  category: AssessmentCategory;
  max_score: number;
  weight: number;
  due_date: string | null;
  order_index: number;
};

const categoryDefaults: Record<AssessmentCategory, number> = {
  cat: 30,
  assignment: 30,
  project: 30,
  lab: 30,
  exam: 100,
};

const presets: Record<string, Array<[string, AssessmentCategory, number]>> = {
  "2 CATs + Exam": [["CAT 1", "cat", 15], ["CAT 2", "cat", 15], ["Main Exam", "exam", 70]],
  "3 CATs + Exam": [["CAT 1", "cat", 10], ["CAT 2", "cat", 10], ["CAT 3", "cat", 10], ["Main Exam", "exam", 70]],
  "2 CATs + Assignment + Exam": [
    ["CAT 1", "cat", 10], ["CAT 2", "cat", 10], ["Assignment", "assignment", 10], ["Main Exam", "exam", 70],
  ],
  "2 CATs + Project + Exam": [
    ["CAT 1", "cat", 10], ["CAT 2", "cat", 10], ["Project", "project", 10], ["Main Exam", "exam", 70],
  ],
};

function fromPreset(rows: Array<[string, AssessmentCategory, number]>): AssessmentDraft[] {
  return rows.map(([title, category, weight], order_index) => ({
    title,
    category,
    max_score: categoryDefaults[category],
    weight,
    due_date: null,
    order_index,
  }));
}

function dateTimeLocal(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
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
  const totalWeight = assessments.reduce((sum, item) => sum + (Number(item.weight) || 0), 0);
  const valid = Math.abs(totalWeight - 100) < 0.01;

  function update(index: number, patch: Partial<AssessmentDraft>) {
    onChange(assessments.map((item, current) => current === index ? { ...item, ...patch } : item));
  }

  return (
    <div className="mt-3">
      <label className="mr-2">Quick setup
        <ThemedSelect className="ml-2" defaultValue="" onChange={event => {
          const value = event.currentTarget.value;
          if (value === "Custom") return;
          const rows = presets[value];
          if (rows) {
            const next = fromPreset(rows).map(item => {
              const existing = assessments.find(saved => saved.category === item.category && saved.title.trim().toLowerCase() === item.title.toLowerCase());
              return existing ? { ...item, id: existing.id, due_date: existing.due_date } : item;
            });
            onChange(next);
          }
          event.currentTarget.value = "";
        }}>
          <option value="" disabled>Choose a preset</option>
          {Object.keys(presets).map(name => <option key={name}>{name}</option>)}
          <option>Custom</option>
        </ThemedSelect>
      </label>
      <MatrixBadge dot tone={valid ? "success" : "warning"} role="status" aria-live="polite">
        {valid ? "Weights total 100%." : `Weights total ${Number(totalWeight.toFixed(2))}% — ${totalWeight < 100 ? "under" : "over"} 100%. Drafts can still be saved.`}
      </MatrixBadge>
      <div className="grid gap-2">
        {assessments.map((item, index) => (
          <div className="card flex flex-wrap items-end gap-2" key={item.id ?? `new-${index}`}>
            <label>Title<br /><ThemedInput value={item.title} required onChange={event => update(index, { title: event.target.value })} /></label>
            <label>Category<br /><ThemedSelect value={item.category} onChange={event => update(index, { category: event.target.value as AssessmentCategory })}>
              {(["cat", "assignment", "project", "lab", "exam"] as const).map(category =>
                <option key={category} value={category}>{category[0].toUpperCase() + category.slice(1)}</option>)}
            </ThemedSelect></label>
            <label>Max score<br /><ThemedInput type="number" min="0.01" step="any" value={item.max_score}
              onChange={event => update(index, { max_score: Number(event.target.value) })} /></label>
            <label>Weight %<br /><ThemedInput type="number" min="0" max="100" step="any" value={item.weight}
              onChange={event => update(index, { weight: Number(event.target.value) })} /></label>
            <label>Due date<br /><ThemedInput type="datetime-local" value={dateTimeLocal(item.due_date)}
              onChange={event => update(index, { due_date: event.target.value ? new Date(event.target.value).toISOString() : null })} /></label>
            <ThemedButton variant="ghost" type="button" onClick={() => onChange(assessments
              .filter((_, current) => current !== index)
              .map((assessment, order_index) => ({ ...assessment, order_index })))}>Remove</ThemedButton>
          </div>
        ))}
      </div>
      <ThemedButton className="mt-2" type="button" onClick={() => onChange([...assessments, {
        title: `Assessment ${assessments.length + 1}`,
        category: "cat",
        max_score: 30,
        weight: 0,
        due_date: null,
        order_index: assessments.length,
      }])}>Add assessment</ThemedButton>
    </div>
  );
}
