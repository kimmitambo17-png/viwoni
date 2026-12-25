import type { Unit } from "@/lib/db";
import type { Skill, TechEvent } from "@/lib/useTable";
export type Tier = "tier0_free_overseer" | "tier1_byok" | "tier2_handoff";
export const resolveTier = (task: "chat" | "deep_dive"): Tier => task === "chat" ? "tier0_free_overseer" : "tier2_handoff";
export const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" });
const gap = (a: string, b: string) => Math.round((Date.parse(a) - Date.parse(b)) / 864e5);
// Finance context is opt-in and aggregated; raw health notes and account balances stay out of model prompts.
export const academicContext = (units: Unit[]) => units.map(u => {
  const schedule = u.assessments.filter(a => a.due >= today()).map(a => `${a.kind} ${a.due}`);
  const grades = u.unit_assessments.map(a => {
    const score = a.assessment_scores.find(item => item.score !== null)?.score;
    return `${a.title} (${a.category}, ${a.weight}%, max ${a.max_score}${score == null ? "" : `, score ${score}`})`;
  });
  return `${u.code} ${u.name}: assessments: ${grades.join(", ") || "not configured"}; upcoming dates: ${schedule.join(", ") || "none"}`;
}).join("\n");
export const careerContext = (s: Skill[], e: TechEvent[]) => [...s.map(x => `Skill ${x.name} ${x.progress}%`), ...e.filter(x => x.starts >= today()).map(x => `Event ${x.name} ${x.starts}`)].join("\n");
export function nudges(units: Unit[], events: TechEvent[]): string[] {
  const now = today();
  const cats = units.flatMap(u => u.assessments.filter(a => a.kind === "CAT" && a.due >= now).map(a => ({ ...a, code: u.code })));
  const out = cats.filter(c => gap(c.due, now) <= 7).map(c => `${c.code} CAT in ${gap(c.due, now)} days.`);
  for (const e of events.filter(e => e.starts >= now && gap(e.starts, now) <= 14)) {
    const clash = cats.find(c => Math.abs(gap(c.due, e.starts)) <= 3);
    out.push(clash ? `${e.name} is close to the ${clash.code} CAT. Prepare early.` : `${e.name} in ${gap(e.starts, now)} days.`);
  }
  out.push(out.length ? "Keep coding to a 25 minute block today." : "No clashes soon: try a 60 minute coding block.");
  return out;
}
