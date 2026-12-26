"use client";

import Link from "next/link";
import DotBar from "@/components/viz/DotBar";
import { db } from "@/lib/db";
import { today } from "@/lib/ai";
import { useTable } from "@/lib/useTable";

type WaterLog = { id: string; date: string; kind: string; value: string };

export default function HealthWidget() {
  const { rows, run, error } = useTable<WaterLog>("health_logs", "date");
  const water = rows.filter(log => log.date === today() && log.kind === "water (glasses)").reduce((sum, log) => sum + Number(log.value || 0), 0);

  return (
    <section className="card widget health-widget">
      <header className="widget-heading"><div><p className="eyebrow">TAKE CARE OF YOU</p><h2><Link href="/health">Health</Link></h2></div><span className="widget-meta">TODAY</span></header>
      <div className="health-columns">
        <div className="health-measure"><span className="eyebrow">WATER</span><strong data-numeric>{water}<small>/8</small></strong><p>glasses today</p><DotBar label="Water" total={8} value={water} /><button aria-label="Add one glass of water" disabled={water >= 8} onClick={() => void run(db.from("health_logs").insert({ date: today(), kind: "water (glasses)", value: "1" }))} type="button">+ Add glass</button></div>
        <div className="health-measure"><span className="eyebrow">SLEEP</span><strong data-numeric>—<small>/8h</small></strong><p>log sleep in Health</p><DotBar label="Sleep progress, unlogged" total={16} value={0} /><Link className="health-log-link" href="/health">Open tracker →</Link></div>
      </div>
      {error && <p className="widget-error">{error}</p>}
    </section>
  );
}
