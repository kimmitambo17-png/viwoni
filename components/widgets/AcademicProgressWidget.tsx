"use client";

import { useState } from "react";
import Link from "next/link";
import type { Unit } from "@/lib/db";
import { earnedScore } from "@/lib/db";
import DotProgressRing from "@/components/viz/DotProgressRing";

const tabs = ["Overview", "Courses", "Performance", "Modules", "Assignments", "Exams"];

export default function AcademicProgressWidget({ units }: { units: Unit[] }) {
  const [tab, setTab] = useState("Overview");
  const year = units.length ? Math.max(...units.map(unit => unit.year)) : new Date().getFullYear();
  const semesterUnits = units.filter(unit => unit.year === year);
  const courses = semesterUnits.slice(0, 2);

  return (
    <section className="card widget academic-widget">
      <header className="widget-heading">
        <div><p className="eyebrow">JOMO KENYATTA UNIVERSITY</p><h2>Academic progress</h2></div>
        <span className="widget-meta">{year}/{year + 1} · Semester {semesterUnits[0]?.semester ?? 1}</span>
      </header>
      <div className="academic-courses">
        {courses.map(unit => {
          const progress = Math.round(earnedScore(unit) ?? 0);
          return (
            <Link href={`/academics/${unit.id}`} className="academic-course" key={unit.id}>
              <DotProgressRing label={`${unit.code} progress: ${progress}%`} size={67} value={progress} />
              <div><p className="eyebrow">{unit.code}</p><h3>{unit.name}</h3>
                <span className="status-line"><i />{progress ? "On track" : "In progress"}</span>
              </div>
            </Link>
          );
        })}
        {!courses.length && <p className="widget-empty">Add your current courses in Academics to see progress here.</p>}
      </div>
      <nav aria-label="Academic sections" className="widget-tabs">
        {tabs.map(item => <button aria-pressed={tab === item} className={tab === item ? "active" : ""} key={item} onClick={() => setTab(item)} type="button">{item}</button>)}
      </nav>
    </section>
  );
}
