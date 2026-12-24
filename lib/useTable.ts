"use client";
import { useCallback, useEffect, useState } from "react";
import { getDb } from "@/lib/db";
import { subscribeToDataChanges } from "@/lib/data-refresh";
export function useTable<T>(table: string, order: string) {
  const [rows, setRows] = useState<T[]>([]);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      const r = await getDb().from(table).select("*").order(order);
      if (r.error) setError(r.error.message);
      else { setRows(r.data as T[]); setError(""); }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load your records.");
    }
  }, [table, order]);
  useEffect(() => {
    void load();
    return subscribeToDataChanges(() => { void load(); });
  }, [load]);
  async function run(q: PromiseLike<{ error: { message: string } | null }>) {
    const r = await q; setError(r.error?.message ?? ""); await load();
  }
  return { rows, error, run };
}
export type Skill = { id: string; name: string; progress: number; milestone: string; coursework: string };
export type TechEvent = { id: string; name: string; starts: string; url: string; prep: { t: string; done: boolean }[] };
