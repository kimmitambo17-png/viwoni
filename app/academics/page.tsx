"use client";
import Link from "next/link";
import type { FormEvent } from "react";
import { useUnits } from "@/components/useUnits";
import { average, db } from "@/lib/db";

export default function Academics() {
  const { units = [], error, run } = useUnits();
  function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    run(db.from("units").insert(Object.fromEntries(new FormData(form))));
    form.reset();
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
          <button>Add unit</button>
        </form>
      </section>
      {terms.map(t => {
        const list = units.filter(u => `Year ${u.year}, semester ${u.semester}` === t);
        const weak = list.filter(u => (average(u) ?? 100) < 70).map(u => u.code);
        return (
          <section className="route-group liquid-glass liquid-sheen" key={t}>
            <h2 className="!mt-0">{t}</h2>
            {list.map(u => <Link key={u.id} href={`/academics/${u.id}`} className="card liquid-sheen mb-2 block">{u.code} {u.name}: {average(u) ?? "–"}%</Link>)}
            <p className="text-slate-400">To improve: {weak.join(", ") || "nothing below 70% so far"}</p>
          </section>
        );
      })}
    </div>
  );
}
