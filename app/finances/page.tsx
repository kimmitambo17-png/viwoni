"use client";
import { useCallback, useEffect, useState } from "react";
import Crud, { type Row } from "@/components/Crud";
import { db } from "@/lib/db";
import { today } from "@/lib/ai";
const kes = (n: number) => `KES ${Math.round(n).toLocaleString("en-KE")}`;
const age = (d: string) => (Date.parse(today()) - Date.parse(d)) / 864e5;
export default function Finances() {
  const [data, setData] = useState<{ tx: Row[]; budgets: Row[]; goals: Row[] }>({ tx: [], budgets: [], goals: [] });
  const load = useCallback(async () => {
    const [a, b, c] = await Promise.all(["transactions", "budgets", "goals"].map(t => db.from(t).select("*")));
    setData({ tx: a.data ?? [], budgets: b.data ?? [], goals: c.data ?? [] });
  }, []);
  useEffect(() => { load(); }, [load]);
  const sum = (rows: Row[]) => rows.reduce((s, r) => s + Number(r.amount), 0);
  const within = (days: number) => data.tx.filter(t => age(String(t.date)) >= 0 && age(String(t.date)) < days);
  const weekly = sum(within(28)) / 4;
  return (<div className="route-stack route-stagger">
    <div className="card liquid-sheen mt-4">
      <p>Today: {kes(sum(within(1)))} · Last 7 days: {kes(sum(within(7)))}</p>
      {data.budgets.map(b => {
        const length = b.period === "week" ? 7 : b.period === "month" ? 30 : 120;
        const spent = sum(data.tx.filter(t => { const n = (Date.parse(String(t.date)) - Date.parse(String(b.starts))) / 864e5; return n >= 0 && n < length && (!b.category || t.category === b.category); }));
        return <p key={b.id}>{b.period} {b.category || "overall"} from {b.starts}: {kes(spent)} of {kes(Number(b.amount))}{spent > Number(b.amount) && " (over)"}</p>;
      })}
      {data.goals.map(g => {
        const left = Math.max(0, Number(g.target) - Number(g.saved));
        const pace = left / Math.max(1, -age(String(g.deadline)) / 7);
        return <p key={g.id}>{g.name}: {left ? `save ${kes(pace)} a week${weekly ? `, about ${Math.round(100 * pace / weekly)}% of your weekly spending` : ""}` : "reached"}</p>;
      })}
    </div>
    <Crud title="Accounts" table="accounts" order="name" fields={[["name", "text"], ["balance", "number"]]} />
    <Crud title="Spending (KES)" table="transactions" order="date" onRows={load} fields={[["date", "date"], ["amount", "number"], ["category", "text"], ["tags?", "text"]]} />
    <Crud title="Budgets" table="budgets" order="starts" onRows={load} fields={[["period", ["week", "month", "semester"]], ["starts", "date"], ["amount", "number"], ["category?", "text"]]} />
    <Crud title="Savings goals" table="goals" order="deadline" onRows={load} fields={[["name", "text"], ["target", "number"], ["saved", "number"], ["deadline", "date"]]} />
  </div>);
}
