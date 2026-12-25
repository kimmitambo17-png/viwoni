"use client";
import Link from "next/link";
import { useUnits } from "@/components/useUnits";
import Today from "@/components/Today";
import Overseer from "@/components/Overseer";
import { earnedScore, remainingWeight } from "@/lib/db";

export default function Dashboard() {
  const { units, error } = useUnits();
  if (!units) return <p className="p-4">{error || "Loading…"}</p>;
  const latest = Math.max(0, ...units.map(u => u.year * 10 + u.semester));
  const current = units.filter(u => u.year * 10 + u.semester === latest);
  const mathsForScience = units.find(u => u.code.toUpperCase() === "SMA2101" || u.name.toLowerCase().includes("maths for science"));
  const featuredUnits = mathsForScience && !current.some(u => u.id === mathsForScience.id)
    ? [...current, mathsForScience]
    : current;
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" });
  const upcoming = units.flatMap(u => u.assessments.map(a => ({ ...a, u })))
    .filter(a => a.due >= today).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 5);
  return (
    <div className="bento-grid route-stagger mt-4 grid grid-cols-1 gap-4 md:grid-cols-12">
      <Link href="/academics" className="card glass-hover md:col-span-8">
        <h1 className="mb-1 text-2xl font-semibold">JKUAT academic progress</h1>
        <p className="text-muted mb-4">Current units and progress at a glance.</p>
        {featuredUnits.map(u => (
          <div key={u.id} className="mb-2">
            {u.code} {u.name}: {earnedScore(u) == null ? "no marks yet" : `${earnedScore(u)!.toFixed(1)}% earned`}
            {" · "}{remainingWeight(u).toFixed(1)}% remaining
            <div className="glass-progress-track h-2"><div className="glass-progress-fill" style={{ width: `${Math.min(100, earnedScore(u) ?? 0)}%` }} /></div>
          </div>
        ))}
        {!featuredUnits.length && <p className="text-muted">Add your first unit in Academics.</p>}
        {!mathsForScience && <p className="text-muted mt-3">SMA2101 Maths For science · Add this unit in Academics to track it.</p>}
      </Link>
      <section className="card glass-hover md:col-span-4">
        <h2 className="!mt-0">Coming up</h2>
        {upcoming.map(a => <p key={a.id}><Link href={`/academics/${a.u.id}`}>{a.due}: {a.u.code} {a.kind}, {a.title}</Link></p>)}
        {!upcoming.length && <p className="text-muted">No upcoming dates.</p>}
      </section>
      <Today />
      <Overseer units={units} />
      <Link href="/health" className="card glass-hover md:col-span-6">
        <h2 className="!mt-0">Health</h2>
        <p className="text-muted">Open your health and wellness tracker.</p>
      </Link>
      <Link href="/finances" className="card glass-hover md:col-span-6">
        <h2 className="!mt-0">Finances</h2>
        <p className="text-muted">Open your money tracker.</p>
      </Link>
    </div>
  );
}
