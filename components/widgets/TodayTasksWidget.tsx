"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { today } from "@/lib/ai";
import { db } from "@/lib/db";
import { useTable } from "@/lib/useTable";

type Task = { id: string; title: string; date: string; time: string | null; done: string; kind: string };
const categories: Record<string, string> = { study: "Study", assignment: "Assignment", personal: "Personal", read: "Read" };

export default function TodayTasksWidget() {
  const { rows, error, run } = useTable<Task>("tasks", "time");
  const [title, setTitle] = useState("");
  const list = rows.filter(task => task.date <= today() && (task.date === today() || task.done !== "yes"));

  async function addTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    const kind = String(new FormData(event.currentTarget).get("kind") ?? "personal");
    const result = await run(db.from("tasks").insert({ title: trimmed, date: today(), kind }));
    if (!result) setTitle("");
  }

  async function toggleTask(task: Task) {
    await run(db.from("tasks").update({ done: task.done === "yes" ? "no" : "yes" }).eq("id", task.id));
  }

  return (
    <section className="card widget tasks-widget">
      <header className="widget-heading"><div><p className="eyebrow">SMALL STEPS, BIG DAYS</p><h2><Link href="/daily">Today’s tasks</Link></h2></div><span className="widget-meta">{list.filter(task => task.done !== "yes").length} open</span></header>
      <div className="task-list">
        {list.map(task => <label className={`task-row${task.done === "yes" ? " is-done" : ""}`} key={task.id}>
          <input checked={task.done === "yes"} onChange={() => void toggleTask(task)} type="checkbox" />
          <span className="task-name">{task.title}</span><span className={`task-category category-${task.kind}`}>{categories[task.kind] ?? "Personal"}</span>
        </label>)}
        {!list.length && <p className="widget-empty">No tasks yet. Capture one to get started.</p>}
      </div>
      <form className="task-capture" onSubmit={event => void addTask(event)}>
        <input aria-label="Quick capture task" onChange={event => setTitle(event.currentTarget.value)} placeholder="Quick capture…" value={title} />
        <select aria-label="Task category" name="kind"><option value="study">Study</option><option value="assignment">Assignment</option><option value="personal">Personal</option><option value="read">Read</option></select>
        <button type="submit">+ Add</button>
      </form>
      {error && <p aria-live="polite" className="widget-error">{error}</p>}
    </section>
  );
}
