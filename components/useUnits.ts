"use client";
import { useCallback, useEffect, useState } from "react";
import { db, type Unit } from "@/lib/db";

export function useUnits() {
  const [units, setUnits] = useState<Unit[]>();
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const { data, error } = await db.from("units").select("*, topics(*), assessments(*)").order("code");
    if (error) setError(error.message); else setUnits(data as Unit[]);
  }, []);
  useEffect(() => { load(); }, [load]);
  async function run(q: PromiseLike<{ error: { message: string } | null }>) {
    const { error } = await q;
    setError(error?.message ?? "");
    await load();
  }
  return { units, error, run };
}
