import { createClient } from "@supabase/supabase-js";

export const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);

export type Topic = { id: string; title: string; done: boolean };
export type Assessment = { id: string; kind: string; title: string; due: string; plan: string };
export type Unit = {
  id: string; year: number; semester: number; code: string; name: string; notes: string;
  target: number | null; assignments: number | null; cats: number | null; exam: number | null;
  topics: Topic[]; assessments: Assessment[];
};

// Marks earned out of 100 (assignments 10, CATs 20, exam 70), as a percentage of what has been marked.
export function average(u: Unit): number | null {
  let got = 0, weight = 0;
  for (const [v, w] of [[u.assignments, .1], [u.cats, .2], [u.exam, .7]] as const)
    if (v != null) { got += v * w; weight += w; }
  return weight ? Math.round(got / weight) : null;
}

export function needed(u: Unit): string {
  if (u.assignments == null || u.cats == null) return "Enter assignment and CAT marks.";
  const base = .1 * u.assignments + .2 * u.cats;
  if (u.exam != null) return `Final mark: ${(base + .7 * u.exam).toFixed(1)}%`;
  if (u.target == null) return "Set a target.";
  const n = (u.target - base) / .7;
  return n > 100 ? "Target is out of reach." : n <= 0 ? "Target already secured." : `You need ${n.toFixed(1)}% in the exam.`;
}
