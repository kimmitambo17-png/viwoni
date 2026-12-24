"use client";
import Link from "next/link";
import type { FormEvent } from "react";
import { db } from "@/lib/db";
import { today } from "@/lib/ai";
import { useTable } from "@/lib/useTable";
export default function Today() {
  const { rows, error, run } = useTable<{ id: string; title: string; date: string; time: string | null; done: string }>("tasks", "time");
  const list = rows.filter(t => t.done === "no" && t.date <= today());
  function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = e.currentTarget;
    run(db.from("tasks").insert({ title: String(new FormData(f).get("title")), date: today() })); f.reset();
  }
  return (
    <section className="card liquid-sheen glass-hover md:col-span-4">
      <h2 className="!mt-0"><Link href="/daily">Today</Link></h2>
      {list.map(t => <p key={t.id}>{t.time?.slice(0, 5)} {t.title}</p>)}
      <form onSubmit={add} className="mt-2 flex gap-2"><input name="title" placeholder="Quick capture" required className="min-w-0 flex-1" /><button>Add</button></form>
      <p className="text-red-400">{error}</p>
    </section>
  );
}
