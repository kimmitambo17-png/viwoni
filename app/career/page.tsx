"use client";
import { useEffect, useState, type FormEvent } from "react";
import Handoff from "@/components/Handoff";
import { useUnits } from "@/components/useUnits";
import { db } from "@/lib/db";
import { academicContext, careerContext } from "@/lib/ai";
import { syncGitHub } from "@/lib/github";
import { useTable, type Skill, type TechEvent } from "@/lib/useTable";
export default function Career() {
  const skills = useTable<Skill>("skills", "name"), events = useTable<TechEvent>("tech_events", "starts");
  const { units = [] } = useUnits();
  const [gh, setGh] = useState<Awaited<ReturnType<typeof syncGitHub>>>({});
  useEffect(() => { syncGitHub().then(setGh); }, []);
  function add(table: string, run: typeof skills.run) {
    return (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault(); const form = e.currentTarget;
      run(db.from(table).insert(Object.fromEntries(new FormData(form)))); form.reset();
    };
  }
  const prep = (ev: TechEvent, list: TechEvent["prep"]) => events.run(db.from("tech_events").update({ prep: list }).eq("id", ev.id));
  const repos = gh.digest?.repos.map(r => `${r.name} (${r.language ?? "unknown"}) ${r.html_url}`).join("\n") ?? "No repositories synced.";
  const context = `${careerContext(skills.rows, events.rows)}\n\nRepositories:\n${repos}\n\nCoursework:\n${academicContext(units)}`;
  return (
    <div className="route-stack route-stagger">
      <p className="text-red-400">{skills.error || events.error}</p>
      <p className="mt-3"><a className="underline" href="/career/manage">Edit or delete skills, events and takeaways</a></p>
      <h2>Languages and skills</h2>
      {skills.rows.map(s => (
        <div key={s.id} className="card liquid-sheen mb-2">
          {s.name}: {s.progress}% <span className="text-slate-400">{s.milestone} {s.coursework && `· Coursework gap: ${s.coursework}`}</span>
          <input type="range" className="block w-full" defaultValue={s.progress} onPointerUp={e => skills.run(db.from("skills").update({ progress: Number(e.currentTarget.value) }).eq("id", s.id))} onKeyUp={e => skills.run(db.from("skills").update({ progress: Number(e.currentTarget.value) }).eq("id", s.id))} />
        </div>
      ))}
      <form onSubmit={add("skills", skills.run)} className="flex flex-wrap gap-2"><input name="name" placeholder="Language or skill" required /><input name="milestone" placeholder="Next milestone" /><input name="coursework" placeholder="Coursework gap" /><button>Add skill</button></form>
      <h2>GitHub</h2>
      <p>{gh.warning} {gh.digest && `${gh.digest.pushes} recent public pushes.`} <button onClick={() => syncGitHub(true).then(setGh)}>Sync</button></p>
      {gh.digest?.repos.map(r => <p key={r.name}><a className="underline" href={r.html_url}>{r.name}</a> {r.language} · pushed {r.pushed_at.slice(0, 10)}</p>)}
      <h2>Hackathons and events</h2>
      {events.rows.map(ev => (
        <div key={ev.id} className="card liquid-sheen mb-2">
          {ev.starts}: {ev.name} {/^https?:\/\//.test(ev.url) && <a className="underline" href={ev.url}>link</a>}
          {ev.prep.map((p, i) => <label key={i} className="block"><input type="checkbox" checked={p.done} onChange={() => prep(ev, ev.prep.map((x, j) => i === j ? { ...x, done: !x.done } : x))} /> {p.t}</label>)}
          <form onSubmit={e => { e.preventDefault(); const f = e.currentTarget; prep(ev, [...ev.prep, { t: String(new FormData(f).get("t")), done: false }]); f.reset(); }} className="mt-2 flex gap-2"><input name="t" placeholder="Prep step" required /><button>Add</button></form>
        </div>
      ))}
      <form onSubmit={add("tech_events", events.run)} className="flex flex-wrap gap-2"><input name="name" placeholder="Event" required /><input name="starts" type="date" required /><input name="url" type="url" placeholder="Link" /><button>Add event</button></form>
      <h2>Deep dives</h2>
      {[["repo", "Architecture review", "Review my repositories and propose a refactoring plan. Ask me for code you need."],
        ["drill", "Hackathon and interview drill", "Help with hackathon ideas and a pitch, then quiz me on data structures and algorithms."],
        ["roadmap", "Roadmap", "Recommend CS projects that link to my coursework."]].map(([k, t, task]) => <Handoff key={k} scope="career" refKey={k} title={t} task={task} context={context} />)}
    </div>
  );
}
