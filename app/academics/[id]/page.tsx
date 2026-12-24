"use client";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import Handoff from "@/components/Handoff";
import { useUnits } from "@/components/useUnits";
import { db, needed } from "@/lib/db";

export default function UnitPage() {
  const { id } = useParams<{ id: string }>();
  const { units, error, run } = useUnits();
  const [files, setFiles] = useState<string[]>([]);
  const [fileError, setFileError] = useState("");
  const folder = useCallback(async () => `${(await db.auth.getUser()).data.user!.id}/${id}`, [id]);
  const loadFiles = useCallback(async () => {
    const { data } = await db.storage.from("papers").list(await folder());
    setFiles(data?.map(f => f.name) ?? []);
  }, [folder]);
  useEffect(() => { loadFiles(); }, [loadFiles]);

  const u = units?.find(x => x.id === id);
  if (!u) return <p className="p-4">{error || (units ? "Unit not found." : "Loading…")}</p>;
  const update = (values: object) => run(db.from("units").update(values).eq("id", id));
  function add(table: "topics" | "assessments") {
    return (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const form = e.currentTarget;
      run(db.from(table).insert({ ...Object.fromEntries(new FormData(form)), unit_id: id }));
      form.reset();
    };
  }
  async function upload(file?: File) {
    if (!file) return;
    const { error } = await db.storage.from("papers").upload(`${await folder()}/${Date.now()}-${file.name.replace(/[^\w.-]/g, "_")}`, file);
    setFileError(error?.message ?? "");
    loadFiles();
  }
  async function open(name: string) {
    const { data } = await db.storage.from("papers").createSignedUrl(`${await folder()}/${name}`, 60);
    if (data) location.assign(data.signedUrl);
  }
  return (
    <div className="route-stack route-stagger">
      <header className="route-group liquid-glass liquid-sheen">
        <h1 className="!mt-0 text-2xl font-bold">{u.code} {u.name}</h1>
        <p className="mb-0 text-cyan-300">{needed(u)}</p>
      </header>
      <p className="text-red-400">{error || fileError}</p>
      <section className="route-panel liquid-glass liquid-sheen">
        <div className="flex flex-wrap gap-3">
          {(["assignments", "cats", "exam", "target"] as const).map(k => (
            <label key={k} className="capitalize">{k} %<br />
              <input type="number" min={0} max={100} className="w-24" defaultValue={u[k] ?? ""}
                onBlur={e => update({ [k]: e.target.value === "" ? null : Number(e.target.value) })} />
            </label>
          ))}
        </div>
      </section>
      <section className="route-panel liquid-glass liquid-sheen">
        <h2 className="!mt-0">Topics</h2>
        {u.topics.map(t => <label key={t.id} className="block"><input type="checkbox" checked={t.done} onChange={e => run(db.from("topics").update({ done: e.target.checked }).eq("id", t.id))} /> {t.title}</label>)}
        <form onSubmit={add("topics")} className="mt-2 flex gap-2"><input name="title" placeholder="Topic" required /><button>Add topic</button></form>
      </section>
      <section className="route-panel liquid-glass liquid-sheen">
        <h2 className="!mt-0">Important dates</h2>
        {u.assessments.map(a => <p key={a.id}>{a.due}: {a.kind}, {a.title} <span className="text-slate-400">{a.plan}</span></p>)}
        <form onSubmit={add("assessments")} className="flex flex-wrap gap-2">
          <select name="kind">{["CAT", "Exam", "Assignment", "Project"].map(k => <option key={k}>{k}</option>)}</select>
          <input name="title" placeholder="Title" required /><input name="due" type="date" required />
          <input name="plan" placeholder="Prep plan" /><button>Add date</button>
        </form>
      </section>
      <section className="route-panel liquid-glass liquid-sheen">
        <h2 className="!mt-0">Notes</h2>
        <textarea className="h-40 w-full" defaultValue={u.notes} onBlur={e => update({ notes: e.target.value })} />
      </section>
      <section className="route-panel liquid-glass liquid-sheen">
        <h2 className="!mt-0">Notes files and past papers</h2>
        {files.map(f => <button key={f} className="mr-2 mb-2" onClick={() => open(f)}>{f}</button>)}
        <input type="file" accept="application/pdf,image/*" onChange={e => upload(e.target.files?.[0])} />
      </section>
      <section className="route-panel liquid-glass liquid-sheen">
        <h2 className="!mt-0">Study elsewhere</h2>
        <Handoff scope="academics" refKey={u.id} title={`${u.code} ${u.name}`} task="Help me prepare for my next CAT or exam. Quiz me on weak topics. I will attach past papers myself."
          context={`Topics:\n${u.topics.map(t => `- ${t.title} (${t.done ? "covered" : "not covered"})`).join("\n")}\nDates:\n${u.assessments.map(a => `- ${a.kind} ${a.due}`).join("\n")}\nNotes:\n${u.notes}`} />
        <p className="flex gap-4 underline"><a href="https://notebooklm.google.com">NotebookLM</a><a href="https://claude.ai">Claude</a><a href="https://gemini.google.com">Gemini</a></p>
      </section>
    </div>
  );
}
