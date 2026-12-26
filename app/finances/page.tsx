"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Crud, { type Row } from "@/components/Crud";
import { db } from "@/lib/db";
import { today } from "@/lib/ai";
import BentoPanel from "@/components/ui/BentoPanel";
import DataRowCard from "@/components/ui/DataRowCard";
import EmptyState from "@/components/ui/EmptyState";
import MatrixBadge from "@/components/ui/MatrixBadge";
import Sparkline from "@/components/viz/Sparkline";

type Transaction = Row & { date: string; amount: number; category: string };
type Budget = Row & { period: string; starts: string; amount: number; category: string };
const kes = (value: number) => `KES ${Math.round(value).toLocaleString("en-KE")}`;
const age = (date: string) => (Date.parse(today()) - Date.parse(date)) / 864e5;

export default function Finances() {
  const [data, setData] = useState<{ tx: Transaction[]; budgets: Budget[]; goals: Row[] }>({ tx: [], budgets: [], goals: [] });
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const [transactions, budgets, goals] = await Promise.all(["transactions", "budgets", "goals"].map(table => db.from(table).select("*")));
    const failure = transactions.error ?? budgets.error ?? goals.error;
    if (failure) {
      setError(failure.message);
      return;
    }
    setError("");
    setData({
      tx: (transactions.data ?? []) as Transaction[],
      budgets: (budgets.data ?? []) as Budget[],
      goals: (goals.data ?? []) as Row[],
    });
  }, []);

  useEffect(() => { void load(); }, [load]);

  const sum = (rows: Transaction[]) => rows.reduce((total, row) => total + Number(row.amount), 0);
  const currentMonth = today().slice(0, 7);
  const monthTransactions = data.tx.filter(transaction => transaction.date.slice(0, 7) === currentMonth);
  const monthSpent = sum(monthTransactions);
  const activeBudget = [...data.budgets].filter(budget => budget.period === "month" && budget.starts <= today()).sort((a, b) => b.starts.localeCompare(a.starts))[0];
  const budgetTransactions = monthTransactions.filter(transaction => !activeBudget?.category || transaction.category === activeBudget.category);
  const budgetSpend = sum(budgetTransactions);
  const budgetProgress = activeBudget?.amount ? Math.min(100, budgetSpend / Number(activeBudget.amount) * 100) : 0;
  const last14 = useMemo(() => Array.from({ length: 14 }, (_, index) => {
    const date = new Date(`${today()}T12:00:00`);
    date.setDate(date.getDate() - (13 - index));
    const day = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    return sum(data.tx.filter(transaction => transaction.date === day));
  }), [data.tx]);
  const recent = [...data.tx].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  const within = (days: number) => data.tx.filter(transaction => age(transaction.date) >= 0 && age(transaction.date) < days);
  const weeklyAverage = sum(within(28)) / 4;

  return (
    <div className="route-bento-grid route-stagger">
      <BentoPanel eyebrow="MONEY SNAPSHOT" title="Spending overview"
        actions={<MatrixBadge dot>{currentMonth}</MatrixBadge>}>
        <strong className="money-route-figure" data-numeric>{kes(monthSpent)}</strong>
        <p className="route-caption">Spent this month · Today {kes(sum(within(1)))} · Last 7 days {kes(sum(within(7)))}</p>
        {error && <p className="route-error" role="alert">{error}</p>}
      </BentoPanel>
      <BentoPanel eyebrow="BUDGET CHECK-IN" title="Monthly budget"
        actions={activeBudget && <MatrixBadge dot tone={budgetSpend > Number(activeBudget.amount) ? "warning" : "success"}>{budgetProgress.toFixed(0)}%</MatrixBadge>}>
        {activeBudget ? <>
          <div className="budget-route-figures"><strong>{kes(budgetSpend)}</strong><span>of {kes(Number(activeBudget.amount))}</span></div>
          <div aria-label={`Budget used: ${budgetProgress.toFixed(0)}%`} className="budget-route-track"><span style={{ width: `${budgetProgress}%` }} /></div>
          <p className="route-caption">{activeBudget.category || "Overall"} · started {activeBudget.starts}</p>
        </> : <EmptyState title="Set a budget cap" description="Add a monthly budget below to see how spending tracks against it." />}
      </BentoPanel>
      <BentoPanel className="route-span-2" eyebrow="LAST 14 DAYS" title="Spending trend">
        <Sparkline className="money-route-sparkline" label="Daily spending over the last 14 days" values={last14} />
        <div className="budget-route-figures"><span>Weekly average</span><strong>{kes(weeklyAverage)}</strong></div>
      </BentoPanel>
      <BentoPanel className="route-span-2" eyebrow="RECENT ACTIVITY" title="Latest transactions">
        {recent.map(transaction => <DataRowCard key={transaction.id} title={transaction.category || "Spending"} detail={transaction.date} badge={<MatrixBadge>{kes(Number(transaction.amount))}</MatrixBadge>} />)}
        {!recent.length && <EmptyState title="No transactions yet" description="Add your first expense below." />}
      </BentoPanel>
      <BentoPanel className="route-span-2" eyebrow="BUDGETS" title="Budget progress">
        {data.budgets.map(budget => {
          const length = budget.period === "week" ? 7 : budget.period === "month" ? 30 : 120;
          const spent = sum(data.tx.filter(transaction => {
            const elapsed = (Date.parse(transaction.date) - Date.parse(budget.starts)) / 864e5;
            return elapsed >= 0 && elapsed < length && (!budget.category || transaction.category === budget.category);
          }));
          const ratio = Math.min(100, spent / Number(budget.amount) * 100);
          return <DataRowCard key={budget.id} title={`${budget.period} · ${budget.category || "overall"}`} detail={`${kes(spent)} of ${kes(Number(budget.amount))}`} badge={<MatrixBadge dot>{ratio.toFixed(0)}%</MatrixBadge>}>
            <div className="budget-route-track"><span style={{ width: `${ratio}%` }} /></div>
          </DataRowCard>;
        })}
        {!data.budgets.length && <EmptyState title="No budgets yet" description="Create a weekly or monthly cap below." />}
      </BentoPanel>
      <BentoPanel className="route-span-2" eyebrow="GOALS" title="Savings pace">
        {data.goals.map(goal => {
          const left = Math.max(0, Number(goal.target) - Number(goal.saved));
          const pace = left / Math.max(1, -age(String(goal.deadline)) / 7);
          return <DataRowCard key={goal.id} title={String(goal.name)} detail={left ? `Save ${kes(pace)} per week${weeklyAverage ? ` · ${Math.round(100 * pace / weeklyAverage)}% of weekly spend` : ""}` : "Goal reached"} badge={<MatrixBadge dot tone={left ? "accent" : "success"}>{left ? kes(left) : "Done"}</MatrixBadge>} />;
        })}
        {!data.goals.length && <EmptyState title="No savings goals" description="Add a goal to plan your next milestone." />}
      </BentoPanel>
      <Crud title="Accounts" table="accounts" order="name" fields={[["name", "text"], ["balance", "number"]]} />
      <Crud title="Spending (KES)" table="transactions" order="date" onRows={load} fields={[["date", "date"], ["amount", "number"], ["category", "text"], ["tags?", "text"]]} />
      <Crud title="Budgets" table="budgets" order="starts" onRows={load} fields={[["period", ["week", "month", "semester"]], ["starts", "date"], ["amount", "number"], ["category?", "text"]]} />
      <Crud title="Savings goals" table="goals" order="deadline" onRows={load} fields={[["name", "text"], ["target", "number"], ["saved", "number"], ["deadline", "date"]]} />
    </div>
  );
}
