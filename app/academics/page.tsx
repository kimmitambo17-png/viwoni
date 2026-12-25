"use client";
import Link from "next/link";
import type { FormEvent } from "react";
import { useUnits } from "@/components/useUnits";
import UnitAssessmentEditor, { type AssessmentDraft } from "@/components/UnitAssessmentEditor";
import { db, earnedScore, remainingWeight } from "@/lib/db";
import { useState } from "react";

export default function Academics() {
  const { units = [], error, run } = useUnits();
  const [newAssessments, setNewAssessments] = useState<AssessmentDraft[]>([]);
  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    const result = await db.from("units").insert(values).select("id").single();
    if (result.error) {
      await run(Promise.resolve({ error: result.error }));
      return;
    }
    if (newAssessments.length) {
      const { error: saveError } = await db.from("unit_assessments").insert(newAssessments.map(item => ({
        unit_id: result.data.id,
        title: item.title,
        category: item.category,
        max_score: item.max_score,
        weight: item.weight,
        due_date: item.due_date,
        order_index: item.order_index,
      })));
      if (saveError) {
        const rollback = await db.from("units").delete().eq("id", result.data.id);
        const message = rollback.error
          ? `Assessment setup failed: ${saveError.message}. Unit cleanup also failed: ${rollback.error.message}`
          : `Assessment setup failed: ${saveError.message}. The new unit was removed.`;
        await run(Promise.resolve({ error: { message } }));
        return;
      }
    }
    await run(Promise.resolve({ error: null }));
    form.reset();
    setNewAssessments([]);
  }
  const terms = [...new Set(units.map(u => `Year ${u.year}, semester ${u.semester}`))].sort().reverse();
  return (
    <div className="route-stack route-stagger">
      <p className="text-red-400">{error}</p>
      <section className="route-group liquid-glass liquid-sheen">
        <h2 className="!mt-0">Add a unit</h2>
        <form onSubmit={add} className="flex flex-wrap gap-2">
          <select name="year">{[1, 2, 3, 4].map(n => <option key={n} value={n}>Year {n}</option>)}</select>
          <select name="semester">{[1, 2].map(n => <option key={n} value={n}>Semester {n}</option>)}</select>
          <input name="code" placeholder="Unit code" required /><input name="name" placeholder="Unit name" required />
          <UnitAssessmentEditor assessments={newAssessments} onChange={setNewAssessments} />
          <button>Add unit</button>
        </form>
      </section>
      {terms.map(t => {
        const list = units.filter(u => `Year ${u.year}, semester ${u.semester}` === t);
        const weak = list.filter(u => (earnedScore(u) ?? 100) < 70).map(u => u.code);
        return (
          <section className="route-group liquid-glass liquid-sheen" key={t}>
            <h2 className="!mt-0">{t}</h2>
            {list.map(u => <Link key={u.id} href={`/academics/${u.id}`} className="card liquid-sheen mb-2 block">
              {u.code} {u.name}: {earnedScore(u) === null ? "–" : `${earnedScore(u)!.toFixed(1)}% earned`}
              {" · "}{remainingWeight(u).toFixed(1)}% weight remaining
            </Link>)}
            <p className="text-slate-400">To improve: {weak.join(", ") || "nothing below 70% so far"}</p>
          </section>
        );
      })}
    </div>
  );
}
