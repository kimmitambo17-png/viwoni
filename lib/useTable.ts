"use client";
import { useCallback, useEffect, useState } from "react";
import { db } from "@/lib/db";
import { subscribeToDataChanges } from "@/lib/data-refresh";
export function useTable<T>(table: string, order: string) {
  const [rows, setRows] = useState<T[]>([]);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const r = await db.from(table).select("*").order(order);
    if (r.error) setError(r.error.message); else setRows(r.data as T[]);
  }, [table, order]);
  useEffect(() => {
    load();
    return subscribeToDataChanges(load);
  }, [load]);
  async function run(q: PromiseLike<{ error: { message: string } | null }>) {
    const r = await q; setError(r.error?.message ?? ""); await load();
    return r.error;
  }
  return { rows, error, run };
}
export type Skill = { id: string; name: string; progress: number; milestone: string; coursework: string };
export type TechEvent = { id: string; name: string; starts: string; url: string; prep: { t: string; done: boolean }[] };
