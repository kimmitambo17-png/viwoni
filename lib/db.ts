import { createClient } from "@supabase/supabase-js";

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "https://placeholder.supabase.co";
const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || "placeholder-publishable-key";

export const db = createClient(supabaseUrl, supabaseKey);

export type Topic = { id: string; title: string; done: boolean };
export type Assessment = { id: string; kind: string; title: string; due: string; plan: string };
export type Unit = {
  id: string;
  code: string;
  name: string;
  credits: number;
  target: number;
  year: number;
  semester: number;
  notes?: string;
  assignments?: number;
  cats?: number;
  exam?: number;
  topics: Topic[];
  assessments: Assessment[];
  scores: { cat?: number; exam?: number };
  [key: string]: unknown;
};

export function average(u: Unit): number | null {
  const scores = u.scores ?? {};
  const vals = [scores.cat, scores.exam].filter((v): v is number => typeof v === "number");
  if (!vals.length) return null;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

export function needed(u: Unit): string {
  const cat = u.scores?.cat;
  if (typeof cat !== "number") return "-";
  const req = u.target * 2 - cat;
  if (req <= 0) return "Done";
  if (req > 100) return "Impossible";
  return `${Math.ceil(req)}%`;
}