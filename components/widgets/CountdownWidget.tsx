"use client";

import { useEffect, useState } from "react";
import { readUserConfig, saveUserConfig } from "@/lib/dashboard-preferences";

const DEFAULT_TARGET = "2027-01-01";

export default function CountdownWidget() {
  const [target, setTarget] = useState(DEFAULT_TARGET);
  const [title, setTitle] = useState("Next milestone");
  const [editing, setEditing] = useState(false);
  const [now, setNow] = useState(0);
  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    try {
      const local: unknown = JSON.parse(window.localStorage.getItem("viwoni_countdown") ?? "null");
      if (local && typeof local === "object") {
        const saved = local as { date?: unknown; title?: unknown };
        if (typeof saved.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(saved.date)) setTarget(saved.date);
        if (typeof saved.title === "string") setTitle(saved.title);
      }
    } catch { /* Continue with the account preference or default countdown. */ }
    let active = true;
    void readUserConfig().then(config => {
      if (!active || !config || typeof config.countdown !== "object" || !config.countdown) return;
      const saved = config.countdown as { date?: unknown; title?: unknown };
      if (typeof saved.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(saved.date)) setTarget(saved.date);
      if (typeof saved.title === "string") setTitle(saved.title);
    }).catch(() => undefined);
    return () => { active = false; window.clearInterval(timer); };
  }, []);
  const remaining = Math.max(0, Math.ceil((new Date(`${target}T23:59:59`).getTime() - now) / 86400000));
  function save() {
    try { window.localStorage.setItem("viwoni_countdown", JSON.stringify({ date: target, title })); } catch { /* Remote sync still reports status. */ }
    void saveUserConfig({ countdown: { date: target, title } }).catch(() => undefined);
    setEditing(false);
  }
  return (
    <section className="card widget countdown-widget">
      <header className="widget-heading"><div><p className="eyebrow">COUNTING DOWN</p><h2>{title}</h2></div><button aria-expanded={editing} className="widget-quiet-button" onClick={() => setEditing(open => !open)} type="button">Edit</button></header>
      <strong className="countdown-number" data-numeric>{remaining}<small>days</small></strong>
      <p className="widget-meta">{new Date(`${target}T12:00:00`).toLocaleDateString("en", { month: "long", day: "numeric", year: "numeric" })}</p>
      {editing && <div className="countdown-editor"><input aria-label="Countdown title" maxLength={48} onChange={event => setTitle(event.currentTarget.value)} value={title} /><input aria-label="Countdown target date" onChange={event => setTarget(event.currentTarget.value)} type="date" value={target} /><button onClick={save} type="button">Save</button></div>}
    </section>
  );
}
