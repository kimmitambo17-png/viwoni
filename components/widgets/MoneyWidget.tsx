"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { db } from "@/lib/db";

type TransactionRow = { date: string; amount: number };
type BudgetRow = { period: string; starts: string; amount: number };
const kes = (value: number) => `KES ${Math.round(value).toLocaleString("en-KE")}`;

export default function MoneyWidget() {
  const [spent, setSpent] = useState(0);
  const [cap, setCap] = useState(0);
  const [dailySpend, setDailySpend] = useState<number[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      const [transactions, budgets] = await Promise.all([
        db.from("transactions").select("date,amount"),
        db.from("budgets").select("period,starts,amount"),
      ]);
      if (!active) return;
      if (transactions.error || budgets.error) {
        setError(transactions.error?.message ?? budgets.error?.message ?? "Money data could not be loaded.");
        return;
      }
      const now = new Date();
      const start = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
      const transactionRows = (transactions.data ?? []) as TransactionRow[];
      const today = now.toISOString().slice(0, 10);
      const monthSpent = transactionRows.filter(row => row.date >= start && row.date <= today).reduce((total, row) => total + Number(row.amount), 0);
      const monthlyCap = ((budgets.data ?? []) as BudgetRow[]).filter(row => row.period === "month" && row.starts >= start && row.starts <= today).reduce((total, row) => total + Number(row.amount), 0);
      const daily = Array.from({ length: 14 }, (_, index) => {
        const date = new Date(now);
        date.setDate(now.getDate() - (13 - index));
        const key = date.toISOString().slice(0, 10);
        return transactionRows.filter(row => row.date === key).reduce((total, row) => total + Number(row.amount), 0);
      });
      setSpent(monthSpent);
      setCap(monthlyCap);
      setDailySpend(daily);
    }
    void load();
    return () => { active = false; };
  }, []);

  const progress = cap > 0 ? Math.min(100, (spent / cap) * 100) : 0;
  const maxDaily = Math.max(1, ...dailySpend);
  const sparkline = dailySpend.map((value, index) => {
    const x = 2 + (index / Math.max(1, dailySpend.length - 1)) * 256;
    const y = 42 - (value / maxDaily) * 36;
    return `${index ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join(" ");
  return (
    <section className="card widget money-widget">
      <header className="widget-heading"><div><p className="eyebrow">SPENDING OVERVIEW</p><h2><Link href="/finances">Money</Link></h2></div><span className="widget-meta">THIS MONTH</span></header>
      <strong className="money-amount" data-numeric>{kes(spent)}</strong>
      <p className="money-caption">{cap ? `of ${kes(cap)} monthly budget` : "Add a monthly budget to set your spending cap."}</p>
      <svg aria-label="Daily spending trend over the last two weeks" className="money-sparkline" preserveAspectRatio="none" role="img" viewBox="0 0 260 48"><path d={sparkline} /></svg>
      <div className="money-progress-track"><span style={{ width: `${progress}%` }} /></div>
      {error && <p className="widget-error">{error}</p>}
    </section>
  );
}
