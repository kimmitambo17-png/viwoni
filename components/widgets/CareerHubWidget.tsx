"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTable, type Skill } from "@/lib/useTable";
import { syncGitHub } from "@/lib/github";

const fallbackSkills = ["Python", "C", "React", "Next.js", "Git"];

export default function CareerHubWidget() {
  const skills = useTable<Skill>("skills", "name").rows;
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [activity, setActivity] = useState<Record<string, number>>({});
  const [activityWarning, setActivityWarning] = useState("");
  useEffect(() => {
    let active = true;
    void syncGitHub().then(result => {
      if (!active) return;
      const entries = result.digest?.activity ?? [];
      setActivity(Object.fromEntries(entries.map(entry => [entry.date, entry.count])));
      if (result.warning) setActivityWarning(result.warning);
    });
    return () => { active = false; };
  }, []);
  const today = new Date();
  const dates = Array.from({ length: 91 }, (_, index) => {
    const date = new Date();
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCDate(today.getUTCDate() - (90 - index));
    return date.toISOString().slice(0, 10);
  });
  const highestCount = Math.max(1, ...Object.values(activity));
  const values = dates.map(date => {
    const count = activity[date] ?? 0;
    return count ? Math.max(1, Math.ceil(count / highestCount * 4)) : 0;
  });
  const weekStart = new Date();
  weekStart.setUTCHours(0, 0, 0, 0);
  weekStart.setUTCDate(weekStart.getUTCDate() - 6);
  const total = Object.entries(activity).filter(([date]) => date >= weekStart.toISOString().slice(0, 10)).reduce((sum, [, count]) => sum + count, 0);
  return (
    <section className="card widget career-widget">
      <header className="widget-heading"><div><p className="eyebrow">BUILD YOUR NEXT CHAPTER</p><h2><Link href="/career">Career hub</Link></h2></div>
        <button aria-expanded={quickAddOpen} aria-label="Show career quick links" className="round-add" onClick={() => setQuickAddOpen(open => !open)} type="button">{quickAddOpen ? "−" : "+"}</button>
      </header>
      <div className="skill-chips">{(skills.length ? skills.map(skill => skill.name) : fallbackSkills).map(skill => <span key={skill}>{skill}</span>)}</div>
      {quickAddOpen && <p className="career-quick-links"><Link href="/career/manage">Manage skills and experience →</Link></p>}
      <div aria-label="Recent GitHub push activity heatmap" className="contribution-grid">{values.map((level, index) => <i aria-label={`${activity[dates[index]] ?? 0} public push events on ${dates[index]}`} className={`contribution-level-${level}`} key={index} />)}</div>
      <p className="career-summary"><strong>{total} public push events</strong> in the last 7 days <span>● Less&nbsp; ▪ More</span></p>
      {activityWarning && <p className="widget-notice">{activityWarning}</p>}
    </section>
  );
}
