"use client";

import { useMemo } from "react";
import Crud from "@/components/Crud";
import { useTable } from "@/lib/useTable";
import { db } from "@/lib/db";
import { today } from "@/lib/ai";
import BentoPanel from "@/components/ui/BentoPanel";
import DataRowCard from "@/components/ui/DataRowCard";
import EmptyState from "@/components/ui/EmptyState";
import MatrixBadge from "@/components/ui/MatrixBadge";
import ThemedButton from "@/components/ui/ThemedButton";
import DotBar from "@/components/viz/DotBar";

type HealthLog = { id: string; date: string; kind: string; value: string };
type HealthIssue = { id: string; date: string; time: string | null; issue: string };

export default function Health() {
  const { rows: logs, error: logError, run } = useTable<HealthLog>("health_logs", "date");
  const issues = useTable<HealthIssue>("health_issues", "date");
  const todayLogs = useMemo(() => logs.filter(log => log.date === today()), [logs]);
  const glasses = todayLogs.filter(log => log.kind === "water (glasses)").reduce((sum, log) => sum + Number(log.value || 0), 0);
  const sleepLog = [...todayLogs].reverse().find(log => log.kind === "sleep (hours)");
  const sleep = Math.max(0, Math.min(8, Number(sleepLog?.value ?? 0)));

  async function addGlass() {
    if (glasses >= 8) return;
    await run(db.from("health_logs").insert({ date: today(), kind: "water (glasses)", value: "1" }));
  }

  return (
    <div className="route-bento-grid route-stagger">
      <BentoPanel className="route-span-full health-safety-panel" eyebrow="A NOTE ON YOUR WELLBEING" title="Viwoni does not diagnose">
        <p>For chest pain, trouble breathing, fainting, heavy bleeding or sudden weakness or confusion, get emergency care now: call <a className="themed-inline-link" href="tel:999">999</a> or <a className="themed-inline-link" href="tel:112">112</a>, or go to the nearest hospital.</p>
      </BentoPanel>
      <BentoPanel eyebrow="HYDRATION" title="Water today" actions={<MatrixBadge dot tone={glasses >= 8 ? "success" : "accent"}>{glasses}/8 glasses</MatrixBadge>}>
        <DotBar label="Water glasses" total={8} value={glasses} />
        <ThemedButton className="health-add-glass" disabled={glasses >= 8} onClick={() => void addGlass()} type="button" variant="primary">+ Add a glass</ThemedButton>
        {logError && <p className="route-error" role="alert">{logError}</p>}
      </BentoPanel>
      <BentoPanel eyebrow="REST & RECOVERY" title="Sleep tracker" actions={<MatrixBadge dot>{sleepLog ? `${Number(sleepLog.value)} hours` : "Not logged"}</MatrixBadge>}>
        <DotBar label="Sleep progress in hours" total={8} value={sleep} />
        <p className="route-caption">Log sleep hours below to fill your nightly progress bar.</p>
      </BentoPanel>
      <BentoPanel className="route-span-2" eyebrow="WELLNESS NOTES" title="Today’s notes">
        {issues.error && <p className="route-error" role="alert">{issues.error}</p>}
        {issues.rows.filter(issue => issue.date === today()).map(issue => <DataRowCard key={issue.id} title={issue.issue} detail={issue.time || "Today"} />)}
        {!issues.rows.some(issue => issue.date === today()) && <EmptyState title="No notes for today" description="Use the health issue log below for symptoms, appointments or wellness notes." />}
      </BentoPanel>
      <Crud title="Measurements" table="measurements" order="date" fields={[["date", "date"], ["age", "number"], ["height", "number"], ["weight", "number"]]} />
      <Crud title="Hydration, sleep and vitals" table="health_logs" order="date" fields={[["date", "date"], ["kind", ["water (glasses)", "water (L)", "sleep (hours)", "other"]], ["value", "text"]]} />
      <Crud title="Health issues and daily notes" table="health_issues" order="date" fields={[["date", "date"], ["time?", "time"], ["issue", "text"]]} />
      <Crud title="Care contacts (add the JKUAT Medical Center number)" table="contacts" order="name" fields={[["name", "text"], ["phone", "tel"], ["note?", "text"]]} />
    </div>
  );
}
