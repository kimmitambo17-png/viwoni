import { z } from "zod";

const date = z.iso.date();
const text = z.string().trim().min(1).max(80);
const money = z.number().positive().max(10_000_000).multipleOf(0.01);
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
  z.strictObject({ type: z.literal("record_assessment"), unit: text, label: text, score: z.number().min(0), outOf: z.number().positive().max(1000), date })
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
]);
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
    "create_unit", "record_assessment", "create_reminder_and_study_plan", "budget_and_save_income",
    "record_expense", "record_income", "set_monthly_budget", "set_savings_target",
  ]),
  records: z.array(z.record(z.string(), z.unknown())),
});
export const CommitBody = z.union([
  z.strictObject({ id: z.uuid(), undo: z.literal(true) }),
  z.strictObject({ id: z.uuid(), action: Action, lines: z.array(z.string()) }),
]);

type Unit = { id: string; code: string; name: string; cats: number | null; assessments: { id: string; kind: string; title: string; due: string; score: number | null; out_of: number | null }[] };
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
      plan: { year: a.year, semester: a.semester, code: a.code.trim(), name: a.name.trim(), notes: "", target: null, assignments: null, cats: null, exam: null },
      lines: [`units: add ${a.code.trim()} ${a.name.trim()} (${a.year}, semester ${a.semester})`],
    };
  }
  if (a.type === "record_assessment") {
    if (a.date > d.today) throw new Error("A score cannot be dated in the future.");
    const u = findUnit(d.units, a.unit);
    const cats = u.assessments.filter(x => x.kind === "CAT");
    const same = cats.filter(x => norm(x.title) === norm(a.label) || x.due === a.date);
    if (same.some(x => x.score != null)) throw new Error("A score is already recorded for that CAT. Nothing was changed.");
    if (same.length > 1) throw new Error("Several CATs match. Give the exact title.");
    const old = same[0];
    const marks = [...cats.filter(x => x.score != null).map(x => x.score! / x.out_of!), a.score / a.outOf];
    const average = Math.round(marks.reduce((s, m) => s + m, 0) / marks.length * 1000) / 10;
    return {
      plan: { unit_id: u.id, assessment_id: old?.id ?? null, title: old?.title ?? a.label, due: old?.due ?? a.date, score: a.score, out_of: a.outOf, cats: average },
      lines: [`assessments: ${old ? "add score to" : "new"} ${u.code} ${old?.title ?? a.label}, ${old?.due ?? a.date}`, `Score: ${a.score}/${a.outOf}`,
        `units.cats: ${u.cats ?? "empty"} → ${average}% (average of ${marks.length} recorded)`,
        ...(u.cats != null && marks.length === 1 ? ["Warning: this replaces the CAT mark you typed in."] : [])],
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
