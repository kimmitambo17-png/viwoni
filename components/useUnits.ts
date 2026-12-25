"use client";
import { useCallback, useEffect, useState } from "react";
import { db, type AssessmentScore, type Unit, type UnitAssessment } from "@/lib/db";
import { subscribeToDataChanges } from "@/lib/data-refresh";

export function useUnits() {
  const [units, setUnits] = useState<Unit[]>();
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const { data, error } = await db.from("units")
      .select("*, topics(*), assessments(*), unit_assessments(*, assessment_scores(*))")
      .order("code");
    if (error) setError(error.message);
    else {
      setError("");
      setUnits((data ?? []).map((unit: Unit) => ({
        ...unit,
        unit_assessments: (unit.unit_assessments ?? []).map((assessment: UnitAssessment) => ({
          ...assessment,
          max_score: Number(assessment.max_score),
          weight: Number(assessment.weight),
          assessment_scores: (assessment.assessment_scores ?? []).map((score: AssessmentScore) => ({
            ...score,
            score: score.score === null ? null : Number(score.score),
          })),
        })),
      })) as Unit[]);
    }
  }, []);
  useEffect(() => {
    load();
    return subscribeToDataChanges(load);
  }, [load]);
  async function run(q: PromiseLike<{ error: { message: string } | null }>) {
    const { error } = await q;
    setError(error?.message ?? "");
    await load();
    return error;
  }
  return { units, error, run, refresh: load };
}
