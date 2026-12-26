import { createClient } from "@supabase/supabase-js";

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "https://placeholder.supabase.co";
const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || "placeholder-publishable-key";

export const db = createClient(supabaseUrl, supabaseKey);

export type Topic = { id: string; title: string; done: boolean };
export type Assessment = { id: string; kind: string; title: string; due: string; plan: string };
export type AssessmentCategory = "cat" | "assignment" | "project" | "lab" | "exam";
export type AssessmentScore = { id: string; user_id: string; score: number | null; completed: boolean };
export type UnitAssessment = {
  id: string;
  unit_id: string;
  title: string;
  category: AssessmentCategory;
  max_score: number;
  weight: number;
  due_date: string | null;
  notes: string;
  order_index: number;
  created_at: string;
  assessment_scores: AssessmentScore[];
};
export type Unit = {
  id: string;
  code: string;
  name: string;
  credits: number;
  target: number;
  year: number;
  semester: number;
  notes?: string;
  topics: Topic[];
  assessments: Assessment[];
  unit_assessments: UnitAssessment[];
  [key: string]: unknown;
};

export function earnedScore(u: Unit): number | null {
  const items = u.unit_assessments ?? [];
  if (!items.some(item => item.assessment_scores?.some(score => score.score !== null))) return null;
  return items.reduce((total, item) => {
    const score = item.assessment_scores?.find(value => value.score !== null)?.score;
    return typeof score === "number" && item.max_score > 0
      ? total + score / item.max_score * item.weight
      : total;
  }, 0);
}

export function remainingWeight(u: Unit): number {
  return (u.unit_assessments ?? []).reduce((total, item) => {
    const graded = item.assessment_scores?.some(score => score.score !== null);
    return total + (graded ? 0 : item.weight);
  }, 0);
}