"use client";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import Handoff from "@/components/Handoff";
import UnitAssessmentEditor, { type AssessmentDraft } from "@/components/UnitAssessmentEditor";
import UnitQuickStudy from "@/components/UnitQuickStudy";
import { useUnits } from "@/components/useUnits";
import { db, earnedScore, remainingWeight } from "@/lib/db";

export default function UnitPage() {
  const { id } = useParams<{ id: string }>();
  const { units, error, run } = useUnits();
  const [files, setFiles] = useState<string[]>([]);
  const [fileError, setFileError] = useState("");
  const [assessmentError, setAssessmentError] = useState("");
  const [assessmentDrafts, setAssessmentDrafts] = useState<AssessmentDraft[]>([]);
  const folder = useCallback(async () => `${(await db.auth.getUser()).data.user!.id}/${id}`, [id]);
  const loadFiles = useCallback(async () => {
    const { data } = await db.storage.from("papers").list(await folder());
    setFiles(data?.map(f => f.name) ?? []);
  }, [folder]);
  useEffect(() => { loadFiles(); }, [loadFiles]);

  const u = units?.find(x => x.id === id);
  useEffect(() => {
    if (u) {
      setAssessmentDrafts(u.unit_assessments.map(({ id, title, category, max_score, weight, due_date, order_index }) => ({
        id, title, category, max_score, weight, due_date, order_index,
      })));
    }
  }, [u]);
  if (!u) return <p className="p-4">{error || (units ? "Unit not found." : "Loading…")}</p>;
  const unit = u;
  const update = (values: object) => run(db.from("units").update(values).eq("id", id));
  function add(table: "topics" | "assessments") {
    return (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const form = e.currentTarget;
      run(db.from(table).insert({ ...Object.fromEntries(new FormData(form)), unit_id: id }));
      form.reset();
    };
  }
  async function saveAssessmentSetup() {
    setAssessmentError("");
    const draftIds = new Set(assessmentDrafts.flatMap(item => item.id ? [item.id] : []));
    const writes = [
      ...(unit.unit_assessments.filter(item => !draftIds.has(item.id)).length
        ? [db.from("unit_assessments").delete().in("id", unit.unit_assessments.filter(item => !draftIds.has(item.id)).map(item => item.id))]
        : []),
      ...assessmentDrafts.filter(item => item.id).map(item => db.from("unit_assessments").update({
        title: item.title,
        category: item.category,
        max_score: item.max_score,
        weight: item.weight,
        due_date: item.due_date,
        order_index: item.order_index,
      }).eq("id", item.id!)),
      ...(assessmentDrafts.some(item => !item.id)
        ? [db.from("unit_assessments").insert(assessmentDrafts.filter(item => !item.id).map(item => ({
          unit_id: id,
          title: item.title,
          category: item.category,
          max_score: item.max_score,
          weight: item.weight,
          due_date: item.due_date,
          order_index: item.order_index,
        })))]
        : []),
    ];
    if (!unit.unit_assessments.length && !assessmentDrafts.length) return;
    const results = await Promise.all(writes);
    const failed = results.find(result => result.error);
    if (failed?.error) {
      setAssessmentError(failed.error.message);
      return;
    }
    await run(Promise.resolve({ error: null }));
  }
  async function saveScore(assessmentId: string, value: string, completed?: boolean) {
    setAssessmentError("");
    const item = unit.unit_assessments.find(assessment => assessment.id === assessmentId);
    if (!item) return;
    const score = value.trim() === "" ? null : Number(value);
    if (score !== null && (!Number.isFinite(score) || score < 0 || score > item.max_score)) {
      setAssessmentError(`Score must be between 0 and ${item.max_score}.`);
      return;
    }
    const { data, error: userError } = await db.auth.getUser();
    if (userError || !data.user) {
      setAssessmentError(userError?.message ?? "Sign in again to save a score.");
      return;
    }
    const { error: saveError } = await db.from("assessment_scores").upsert({
      assessment_id: assessmentId,
      user_id: data.user.id,
      score,
      completed: completed ?? score !== null,
      updated_at: new Date().toISOString(),
    }, { onConflict: "assessment_id,user_id" });
    if (saveError) {
      setAssessmentError(saveError.message);
      return;
    }
    await run(Promise.resolve({ error: null }));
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
        <h1 className="!mt-0 text-2xl font-bold">{unit.code} {unit.name}</h1>
        <p className="mb-0 text-cyan-300">
          {earnedScore(unit) === null ? "No graded assessments yet" : `${earnedScore(unit)!.toFixed(1)}% earned`}
          {" · "}{remainingWeight(unit).toFixed(1)}% weight remaining
        </p>
      </header>
      <p className="text-red-400">{error || fileError || assessmentError}</p>
      <section className="route-panel liquid-glass liquid-sheen">
        <h2 className="!mt-0">Grade assessments</h2>
        <UnitAssessmentEditor assessments={assessmentDrafts} onChange={setAssessmentDrafts} />
        <button className="mt-2" type="button" onClick={saveAssessmentSetup}>Save assessment setup</button>
        <div className="mt-4 grid gap-2">
          {unit.unit_assessments.map(item => {
            const score = item.assessment_scores[0];
            return <div className="card flex flex-wrap items-center gap-3" key={item.id}>
              <span className="min-w-36">{item.title} · {item.weight}%</span>
              <label>Score / {item.max_score}
                <input className="ml-2 w-24" type="number" min="0" max={item.max_score} step="any"
                  defaultValue={score?.score ?? ""} onBlur={event => saveScore(item.id, event.currentTarget.value)} />
              </label>
              <label><input type="checkbox" checked={score?.completed ?? false}
                onChange={event => saveScore(item.id, score?.score?.toString() ?? "", event.currentTarget.checked)} /> Completed</label>
            </div>;
          })}
        </div>
      </section>
      <section className="route-panel liquid-glass liquid-sheen">
        <h2 className="!mt-0">Topics</h2>
        {unit.topics.map(t => <label key={t.id} className="block"><input type="checkbox" checked={t.done} onChange={e => run(db.from("topics").update({ done: e.target.checked }).eq("id", t.id))} /> {t.title}</label>)}
        <form onSubmit={add("topics")} className="mt-2 flex gap-2"><input name="title" placeholder="Topic" required /><button>Add topic</button></form>
      </section>
      <section className="route-panel liquid-glass liquid-sheen">
        <h2 className="!mt-0">Important dates</h2>
        {unit.assessments.map(a => <p key={a.id}>{a.due}: {a.kind}, {a.title} <span className="text-slate-400">{a.plan}</span></p>)}
        <form onSubmit={add("assessments")} className="flex flex-wrap gap-2">
          <select name="kind">{["CAT", "Exam", "Assignment", "Project"].map(k => <option key={k}>{k}</option>)}</select>
          <input name="title" placeholder="Title" required /><input name="due" type="date" required />
          <input name="plan" placeholder="Prep plan" /><button>Add date</button>
        </form>
      </section>
      <section className="route-panel liquid-glass liquid-sheen">
        <h2 className="!mt-0">Notes</h2>
        <textarea className="h-40 w-full" defaultValue={unit.notes} onBlur={e => update({ notes: e.target.value })} />
      </section>
      <section className="route-panel liquid-glass liquid-sheen">
        <h2 className="!mt-0">Notes files and past papers</h2>
        {files.map(f => <button key={f} className="mr-2 mb-2" onClick={() => open(f)}>{f}</button>)}
        <input type="file" accept="application/pdf,image/*" onChange={e => upload(e.target.files?.[0])} />
      </section>
      <UnitQuickStudy unit={unit} />
      <section className="route-panel liquid-glass liquid-sheen">
        <h2 className="!mt-0">Study elsewhere</h2>
        <Handoff scope="academics" refKey={unit.id} title={`${unit.code} ${unit.name}`} task="Help me prepare for my next CAT or exam. Quiz me on weak topics. I will attach past papers myself."
          context={`Topics:\n${unit.topics.map(t => `- ${t.title} (${t.done ? "covered" : "not covered"})`).join("\n")}\nDates:\n${unit.assessments.map(a => `- ${a.kind} ${a.due}`).join("\n")}\nNotes:\n${unit.notes}`} />
        <p className="flex gap-4 underline"><a href="https://notebooklm.google.com">NotebookLM</a><a href="https://claude.ai">Claude</a><a href="https://gemini.google.com">Gemini</a></p>
      </section>
    </div>
  );
}
