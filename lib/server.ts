import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { today } from "./ai";
import type { Data } from "./actions";
import { summarizeFinances } from "./finance-context";

const requiredEnvironmentVariables = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
] as const;

export class ServerConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ServerConfigurationError";
  }
}

export function configurationResponse(error: unknown) {
  if (!(error instanceof ServerConfigurationError)) return null;
  return Response.json({
    error: error.message,
    details: { requiredEnvironmentVariables },
  }, { status: 503 });
}

// A client that acts as the verified caller, so RLS decides what it can touch.
export async function session(req: Request) {
  const authorization = req.headers.get("authorization");
  const token = authorization?.match(/^Bearer\s+([^\s]+)$/i)?.[1];
  if (!token) return null;

  const url = process.env[requiredEnvironmentVariables[0]]?.trim();
  const key = process.env[requiredEnvironmentVariables[1]]?.trim();
  if (!url || !key) {
    throw new ServerConfigurationError(
      `Supabase is not configured. Set ${requiredEnvironmentVariables.join(" and ")}.`,
    );
  }
  try {
    const parsedUrl = new URL(url);
    if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") throw new Error();
  } catch {
    throw new ServerConfigurationError("NEXT_PUBLIC_SUPABASE_URL must be a valid HTTP(S) URL.");
  }

  const db = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  try {
    const { data, error } = await db.auth.getUser(token);
    return error || !data.user ? null : db;
  } catch {
    return null;
  }
}

export async function loadData(db: SupabaseClient, includeFinanceRecords = false): Promise<Data> {
  const units = await db.from("units")
    .select("id, code, name, assessments(id, kind, title, due), unit_assessments(*, assessment_scores(*))");
  if (units.error) throw new Error("Could not read your records.");
  const academicUnits = (units.data ?? []).map(unit => ({
    ...unit,
    unit_assessments: (unit.unit_assessments ?? []).map(assessment => ({
      ...assessment,
      max_score: Number(assessment.max_score),
      weight: Number(assessment.weight),
      assessment_scores: (assessment.assessment_scores ?? []).map((score: Data["units"][number]["unit_assessments"][number]["assessment_scores"][number]) => ({
        ...score,
        score: score.score === null ? null : Number(score.score),
      })),
    })),
  })) as Data["units"];
  if (!includeFinanceRecords) return { units: academicUnits, goals: [], budgets: [], today: today() };

  const [goals, budgets] = await Promise.all([
    db.from("goals").select("id, name, target, saved, deadline"),
    db.from("budgets").select("id, period, starts, amount, category"),
  ]);
  if (goals.error || budgets.error) throw new Error("Could not read your finance records.");
  return {
    units: academicUnits,
    goals: goals.data.map(goal => ({
      ...goal,
      target: Number(goal.target),
      saved: Number(goal.saved),
    })),
    budgets: budgets.data.map(budget => ({ ...budget, amount: Number(budget.amount) })),
    today: today(),
  };
}

export async function loadFinanceSummary(db: SupabaseClient, todayDate: string) {
  const monthStart = `${todayDate.slice(0, 7)}-01`;
  const [year, month] = todayDate.slice(0, 7).split("-").map(Number);
  const nextMonthStart = new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10);
  const [transactions, incomes, budgets, goals] = await Promise.all([
    db.from("transactions").select("date, amount, category").gte("date", monthStart).lte("date", todayDate),
    db.from("incomes").select("date, amount").gte("date", monthStart).lte("date", todayDate),
    db.from("budgets").select("period, starts, amount, category")
      .eq("period", "month").gte("starts", monthStart).lt("starts", nextMonthStart),
    db.from("goals").select("name, target, saved, deadline"),
  ]);
  if (transactions.error || incomes.error || budgets.error || goals.error) {
    throw new Error("Could not read the opt-in finance summary.");
  }
  return summarizeFinances({
    today: todayDate,
    transactions: transactions.data,
    incomes: incomes.data,
    budgets: budgets.data,
    goals: goals.data,
  });
}
