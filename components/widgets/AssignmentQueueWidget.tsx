"use client";

import Link from "next/link";
import type { Unit } from "@/lib/db";
import { today } from "@/lib/ai";

export default function AssignmentQueueWidget({ units }: { units: Unit[] }) {
  const upcoming = units.flatMap(unit => unit.assessments
    .filter(assessment => assessment.due >= today())
    .map(assessment => ({ ...assessment, unit })))
    .sort((a, b) => a.due.localeCompare(b.due))
    .slice(0, 5);
  return (
    <section className="card widget assignment-queue-widget">
      <header className="widget-heading"><div><p className="eyebrow">STAY A STEP AHEAD</p><h2>Assignment queue</h2></div><span className="widget-meta">{upcoming.length} UPCOMING</span></header>
      {upcoming.map(item => <Link className="assignment-item" href={`/academics/${item.unit.id}`} key={`${item.unit.id}-${item.id}`}><span className="assignment-date">{item.due}</span><span className="assignment-name"><strong>{item.title}</strong><small>{item.unit.code} · {item.kind}</small></span><i>Upcoming</i></Link>)}
      {!upcoming.length && <p className="widget-empty">No upcoming assessments. Enjoy the breathing room.</p>}
    </section>
  );
}
