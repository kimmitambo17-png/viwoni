"use client";
import { useCallback, useEffect, useState } from "react";
import { getDb, type Unit } from "@/lib/db";
import { subscribeToDataChanges } from "@/lib/data-refresh";

export function useUnits() {
  const [units, setUnits] = useState<Unit[]>();
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      const { data, error } = await getDb().from("units").select("*, topics(*), assessments(*)").order("code");
      if (error) setError(error.message);
      else { setUnits(data as Unit[]); setError(""); }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load your units.");
    }
  }, []);
  useEffect(() => {
    void load();
    return subscribeToDataChanges(() => { void load(); });
  }, [load]);
  async function run(q: PromiseLike<{ error: { message: string } | null }>) {
    const { error } = await q;
    setError(error?.message ?? "");
    await load();
  }
  return { units, error, run };
}
