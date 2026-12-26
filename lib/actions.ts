import { z } from "zod";
import { unitAssessmentPreviewLines } from "@/lib/action-preview";

const date = z.iso.date();
const text = z.string().trim().min(1).max(80);
const money = z.number().positive().max(10_000_000).multipleOf(0.01);
const assessmentCategory = z.enum(["cat", "assignment", "project", "lab", "exam"]);
const normalizedAssessmentCategory = z.preprocess(
  value => typeof value === "string" ? value.trim().toLowerCase() : value,
  assessmentCategory,
);
const assessmentDate = z.union([z.iso.datetime(), date]).nullable().optional();
type AssessmentCategory = z.infer<typeof assessmentCategory>;
const replaceAssessment = z.strictObject({
  title: text,
  category: normalizedAssessmentCategory.nullish(),
  max_points: z.number().positive().max(1000),
  weight_pct: z.number().min(0).max(100),
});
const year = z.preprocess(value => {
  if (typeof value !== "string") return value;
  const match = value.trim().match(/^(?:year\s*)?([1-4])(?:\s+semester\s*[1-2])?$/i);
  return match ? Number(match[1]) : value;
}, z.number().int().min(1).max(4));
const semester = z.preprocess(value => {
  if (typeof value !== "string") return value;
  const match = value.trim().match(/^(?:semester\s*)?([1-2])$/i);
  return match ? Number(match[1]) : value;
}, z.number().int().min(1).max(2));

const ActionSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("create_unit"), year, semester, code: text, name: text }),
  z.strictObject({
    type: z.literal("replace_assessments"),
    unit: text,
    assessments: z.array(replaceAssessment).min(1).max(40)
      .refine(rows => new Set(rows.map(row => row.title.toLowerCase().replace(/[^a-z0-9]/g, ""))).size === rows.length,
        "Assessment titles must be unique."),
  }),
  z.strictObject({
    type: z.literal("configure_unit_assessments"),
    unit: text,
    assessments: z.array(z.strictObject({
      title: text,
      category: normalizedAssessmentCategory.nullish(),
      maxScore: z.number().positive().max(1000),
      weight: z.number().min(0).max(100),
      dueDate: assessmentDate,
    })).min(1).max(40)
      .refine(rows => new Set(rows.map(row => norm(row.title))).size === rows.length, "Assessment titles must be unique."),
  }),
  z.strictObject({
    type: z.literal("record_assessment"),
    unit: text,
    label: text,
    category: assessmentCategory.optional(),
    score: z.number().min(0),
    outOf: z.number().positive().max(1000),
    date: date.optional(),
  })
    .refine(a => a.score <= a.outOf, "Score is higher than the total."),
  z.strictObject({ type: z.literal("create_reminder_and_study_plan"), title: text, date, unit: text.nullish(),
    reminders: z.array(z.strictObject({ title: text, date })).max(5),
    blocks: z.array(z.strictObject({ title: text, date, time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/) })).max(10) }),
  z.strictObject({ type: z.literal("budget_and_save_income"), from: text, amount: money, date,
    allocations: z.array(z.strictObject({ category: text, amount: money })).min(1).max(10),
    savings: z.strictObject({ goal: text, amount: money }).nullish() }),
  z.strictObject({ type: z.literal("record_expense"), date, amount: money, category: text }),
  z.strictObject({ type: z.literal("record_income"), date, amount: money, from: text }),
  z.strictObject({ type: z.literal("set_monthly_budget"), starts: date, amount: money, category: text.optional() }),
  z.strictObject({ type: z.literal("set_savings_target"), goal: text, target: money, deadline: date }),
]).transform(action => {
  const inferCategory = (title: string): AssessmentCategory => {
    if (/\bcat\b/i.test(title)) return "cat";
    if (/\bexam\b|\bfinal\b/i.test(title)) return "exam";
    if (/\bproject\b/i.test(title)) return "project";
    if (/\blab\b/i.test(title)) return "lab";
    return "assignment";
  };
  if (action.type === "replace_assessments") {
    return {
      type: "configure_unit_assessments" as const,
      unit: action.unit,
      assessments: action.assessments.map(item => ({
        title: item.title,
        category: item.category ?? inferCategory(item.title),
        maxScore: item.max_points,
        weight: item.weight_pct,
        dueDate: null,
      })),
    };
  }
  if (action.type === "configure_unit_assessments") {
    return {
      ...action,
      assessments: action.assessments.map(item => ({
        ...item,
        category: item.category ?? inferCategory(item.title),
        dueDate: item.dueDate ?? null,
      })),
    };
  }
  return action;
});
export const Action = z.preprocess(value => {
  if (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    "type" in value &&
    value.type === "add_unit"
  ) {
    return { ...value, type: "create_unit" };
  }
  return value;
}, ActionSchema);
export type Action = z.infer<typeof Action>;
export const CommitResult = z.strictObject({
  id: z.uuid(),
  type: z.enum([
    "create_unit", "configure_unit_assessments", "record_assessment", "create_reminder_and_study_plan", "budget_and_save_income",
    "record_expense", "record_income", "set_monthly_budget", "set_savings_target",
  ]),
  records: z.array(z.record(z.string(), z.unknown())),
});
export const CommitBody = z.union([
  z.strictObject({ id: z.uuid(), undo: z.literal(true) }),
  z.strictObject({ id: z.uuid(), action: Action, lines: z.array(z.string()) }),
]);

type UnitAssessment = {
  id: string;
  title: string;
  category: z.infer<typeof assessmentCategory>;
  max_score: number;
  weight: number;
  due_date: string | null;
  assessment_scores: { score: number | null }[];
};
type Unit = {
  id: string;
  code: string;
  name: string;
  assessments: { id: string; kind: string; title: string; due: string }[];
  unit_assessments: UnitAssessment[];
};
export type Data = {
  units: Unit[];
  goals: { id: string; name: string; target: number; saved: number; deadline: string }[];
  budgets: { id: string; period: string; starts: string; amount: number; category: string }[];
  today: string;
};

const norm = (s: string) => s.toLowerCase().replace(/\bmathematics\b|\bmath\b/g, "maths").replace(/[^a-z0-9]/g, "");
const kes = (amount: number) => `KES ${amount.toFixed(2)}`;
export function findUnit(units: Unit[], q: string): Unit {
  const n = norm(q);
  let hits = units.filter(u => norm(u.code) === n || norm(u.name) === n);
  if (!hits.length && n.length > 3) hits = units.filter(u => norm(u.name).includes(n));
  if (hits.length !== 1) throw new Error(hits.length ? `"${q}" matches several units. Use the unit code.` : `No unit matches "${q}". Add it in Academics first.`);
  return hits[0];
}

// Turns a validated action into what will be written, plus the lines shown for confirmation.
export function prepare(a: Action, d: Data): { plan: object; lines: string[] } {
  if (a.type === "create_unit") {
    if (d.units.some(u => norm(u.code) === norm(a.code))) throw new Error(`Unit code "${a.code}" already exists.`);
    return {
      plan: { year: a.year, semester: a.semester, code: a.code.trim(), name: a.name.trim(), notes: "", target: null },
      lines: [`units: add ${a.code.trim()} ${a.name.trim()} (${a.year}, semester ${a.semester})`],
    };
  }
  if (a.type === "configure_unit_assessments") {
    const u = findUnit(d.units, a.unit);
    const assessments = a.assessments.map((item, order_index) => ({
      title: item.title.trim(),
      category: item.category,
      max_score: item.maxScore,
      weight: item.weight,
      due_date: item.dueDate && item.dueDate.length === 10
        ? `${item.dueDate}T00:00:00.000Z`
        : item.dueDate ?? null,
      order_index,
    }));
    const existingLine = `Existing structure: ${u.unit_assessments.length
      ? u.unit_assessments.map(item => {
        const score = item.assessment_scores.find(value => value.score !== null)?.score;
        return `${item.title} (${item.category}, ${item.weight}%, max ${item.max_score}${score == null ? "" : `, score ${score}`})`;
      }).join(", ")
      : "empty"}`;
    return {
      plan: { unit_id: u.id, assessments },
      lines: unitAssessmentPreviewLines(u.code, existingLine, a.assessments),
    };
  }
  if (a.type === "record_assessment") {
    const u = findUnit(d.units, a.unit);
    const category = a.category ?? "cat";
    const same = u.unit_assessments.filter(x => x.category === category &&
      (norm(x.title) === norm(a.label) || (a.date != null && x.due_date?.slice(0, 10) === a.date)));
    if (same.length > 1) throw new Error("Several assessments match. Give the exact title.");
    const old = same[0];
    if (!old) throw new Error(`No ${category} assessment named "${a.label}" exists for ${u.code}. Configure the unit assessments first.`);
    if (old.max_score !== a.outOf) throw new Error(`${old.title} is out of ${old.max_score}, not ${a.outOf}.`);
    if (old.assessment_scores.some(value => value.score !== null)) throw new Error("A score is already recorded for that assessment. Nothing was changed.");
    const earned = u.unit_assessments.reduce((sum, item) => {
      const score = item.assessment_scores.find(value => value.score !== null)?.score;
      return typeof score === "number" ? sum + score / item.max_score * item.weight : sum;
    }, 0);
    const remaining = u.unit_assessments.reduce((sum, item) =>
      sum + (item.assessment_scores.some(value => value.score !== null) ? 0 : item.weight), 0);
    const projected = earned + a.score / old.max_score * old.weight;
    return {
      plan: { unit_id: u.id, assessment_id: old.id, score: a.score },
      lines: [
        `assessment_scores: record ${u.code} ${old.title}`,
        `Score: ${a.score}/${old.max_score} (${(a.score / old.max_score * 100).toFixed(1)}%)`,
        `Current earned score: ${earned.toFixed(1)}% → ${projected.toFixed(1)}%`,
        `Weight remaining: ${Math.max(0, remaining - old.weight).toFixed(1)}%`,
      ],
    };
  }
  if (a.type === "create_reminder_and_study_plan") {
    const dates = [...a.reminders, ...a.blocks].map(x => x.date);
    if (a.date < d.today || dates.some(x => x < d.today || x > a.date)) throw new Error("Plan dates must fall between today and the event.");
    const u = a.unit ? findUnit(d.units, a.unit) : null;
    const exists = u?.assessments.some(x => x.kind === "CAT" && x.due === a.date);
    const tasks = [{ title: a.title, kind: "event", date: a.date, time: null },
      ...a.reminders.map(r => ({ ...r, kind: "reminder", time: null })), ...a.blocks.map(b => ({ ...b, kind: "study" }))];
    return {
      plan: { tasks, assessment: u && !exists ? { unit_id: u.id, title: a.title, due: a.date } : null },
      lines: [...tasks.map(t => `tasks (${t.kind}): ${t.date}${t.time ? ` ${t.time}` : ""} ${t.title}`), ...(u && !exists ? [`assessments: ${u.code} CAT on ${a.date}`] : [])],
    };
  }
  if (a.type === "record_expense") {
    if (a.date > d.today) throw new Error("An expense cannot be dated in the future.");
    return {
      plan: { date: a.date, amount: a.amount, category: a.category.trim(), tags: "" },
      lines: [`transactions: record ${kes(a.amount)} in ${a.category.trim()} on ${a.date}`],
    };
  }
  if (a.type === "record_income") {
    if (a.date > d.today) throw new Error("Income cannot be dated in the future.");
    return {
      plan: { date: a.date, amount: a.amount, payer: a.from.trim() },
      lines: [`incomes: record ${kes(a.amount)} from ${a.from.trim()} on ${a.date}`],
    };
  }
  if (a.type === "set_monthly_budget") {
    const category = a.category?.trim() ?? "";
    const matches = d.budgets.filter(b => b.period === "month" && b.starts === a.starts && norm(b.category) === norm(category));
    if (matches.length > 1) throw new Error("Several monthly budgets match. Update one in Finances first.");
    const existing = matches[0];
    return {
      plan: { budget_id: existing?.id ?? null, period: "month", starts: a.starts, amount: a.amount, category },
      lines: [existing
        ? `budgets: update monthly ${category || "overall"} budget from ${kes(existing.amount)} to ${kes(a.amount)} starting ${a.starts}`
        : `budgets: set monthly ${category || "overall"} budget to ${kes(a.amount)} starting ${a.starts}`],
    };
  }
  if (a.type === "set_savings_target") {
    if (a.deadline < d.today) throw new Error("A savings target deadline cannot be in the past.");
    const matches = d.goals.filter(g => norm(g.name) === norm(a.goal));
    if (matches.length > 1) throw new Error("Several savings goals match. Update one in Finances first.");
    const existing = matches[0];
    if (existing && a.target < existing.saved) {
      throw new Error("A savings target cannot be less than the amount already saved.");
    }
    return {
      plan: {
        goal_id: existing?.id ?? null,
        name: existing?.name ?? a.goal.trim(),
        target: a.target,
        saved: existing?.saved ?? 0,
        deadline: a.deadline,
      },
      lines: [existing
        ? `goals: update ${existing.name} target from ${kes(existing.target)} to ${kes(a.target)} by ${a.deadline}`
        : `goals: set ${a.goal.trim()} savings target to ${kes(a.target)} by ${a.deadline}`],
    };
  }
  const cents = (n: number) => Math.round(n * 100);
  const used = a.allocations.reduce((s, x) => s + cents(x.amount), cents(a.savings?.amount ?? 0));
  if (used > cents(a.amount)) throw new Error("The budget and savings add up to more than the income.");
  const goal = a.savings && d.goals.find(g => norm(g.name) === norm(a.savings!.goal));
  const deadline = new Date(Date.parse(a.date) + 120 * 864e5).toISOString().slice(0, 10);
  return {
    plan: { date: a.date, amount: a.amount, from: a.from, budgets: a.allocations,
      saving: a.savings ? { goal_id: goal?.id ?? null, name: a.savings.goal, amount: a.savings.amount, deadline } : null },
    lines: [`incomes: KES ${a.amount} from ${a.from}, ${a.date}`, ...a.allocations.map(x => `budgets (semester): ${x.category} KES ${x.amount}`),
      ...(a.savings ? [goal ? `goals: ${goal.name} saved ${goal.saved} → ${(cents(goal.saved) + cents(a.savings.amount)) / 100}` : `goals: new "${a.savings.goal}" KES ${a.savings.amount}, deadline ${deadline}`] : []),
      `Total allocated: KES ${used / 100}. Unallocated: KES ${(cents(a.amount) - used) / 100}`, "Account balances are not changed."],
  };
}
