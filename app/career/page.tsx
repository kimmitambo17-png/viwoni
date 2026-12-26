"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import Handoff from "@/components/Handoff";
import { useUnits } from "@/components/useUnits";
import { db } from "@/lib/db";
import { academicContext, careerContext } from "@/lib/ai";
import { syncGitHub, type Digest } from "@/lib/github";
import { useTable, type Skill, type TechEvent } from "@/lib/useTable";
import BentoPanel from "@/components/ui/BentoPanel";
import DataRowCard from "@/components/ui/DataRowCard";
import EmptyState from "@/components/ui/EmptyState";
import MatrixBadge from "@/components/ui/MatrixBadge";
import ThemedButton from "@/components/ui/ThemedButton";
import ThemedInput from "@/components/ui/ThemedInput";
import ActivityHeatmap from "@/components/viz/ActivityHeatmap";

function activityForHeatmap(digest?: Digest): { values: number[]; total: number } {
  const counts = new Map((digest?.activity ?? []).map(item => [item.date, item.count]));
  const today = new Date();
  const values = Array.from({ length: 84 }, (_, index) => {
    const date = new Date();
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCDate(today.getUTCDate() - (83 - index));
    const key = date.toISOString().slice(0, 10);
    return counts.get(key) ?? 0;
  });
  const total = Object.entries(Object.fromEntries(counts)).filter(([date]) => {
    const start = new Date();
    start.setUTCHours(0, 0, 0, 0);
    start.setUTCDate(start.getUTCDate() - 6);
    return date >= start.toISOString().slice(0, 10);
  }).reduce((sum, [, count]) => sum + count, 0);
  const max = Math.max(1, ...values);
  return { values: values.map(value => value ? Math.max(1, Math.ceil(value / max * 4)) : 0), total };
}

export default function Career() {
  const skills = useTable<Skill>("skills", "name");
  const events = useTable<TechEvent>("tech_events", "starts");
  const { units = [] } = useUnits();
  const [gh, setGh] = useState<{ digest?: Digest; warning?: string }>({});
  const [syncing, setSyncing] = useState(false);

  useEffect(() => { void syncGitHub().then(setGh); }, []);

  function add(table: string, run: typeof skills.run) {
    return (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const form = event.currentTarget;
      void run(db.from(table).insert(Object.fromEntries(new FormData(form)))).then(error => {
        if (!error) form.reset();
      });
    };
  }

  async function sync() {
    setSyncing(true);
    try { setGh(await syncGitHub(true)); }
    finally { setSyncing(false); }
  }

  const prep = (event: TechEvent, list: TechEvent["prep"]) => events.run(db.from("tech_events").update({ prep: list }).eq("id", event.id));
  const repos = gh.digest?.repos ?? [];
  const { values, total } = useMemo(() => activityForHeatmap(gh.digest), [gh.digest]);
  const repoContext = repos.map(repo => `${repo.name} (${repo.language ?? "unknown"}) ${repo.html_url}`).join("\n") || "No repositories synced.";
  const context = `${careerContext(skills.rows, events.rows)}\n\nRepositories:\n${repoContext}\n\nCoursework:\n${academicContext(units)}`;
  const highlighted = [...repos].sort((a, b) => {
    const favorites = ["viwoni", "bensoftprints", "touchline", "shiftlink"];
    const first = favorites.indexOf(a.name.toLowerCase());
    const second = favorites.indexOf(b.name.toLowerCase());
    return (first < 0 ? favorites.length : first) - (second < 0 ? favorites.length : second);
  });

  return (
    <div className="route-bento-grid route-stagger">
      <BentoPanel className="route-span-2" eyebrow="GROW YOUR TOOLKIT" title="Languages & skills"
        actions={<Link className="panel-action-link" href="/career/manage">Manage all →</Link>}>
        {skills.error && <p className="route-error" role="alert">{skills.error}</p>}
        <div className="career-skill-list">
          {skills.rows.map(skill => <DataRowCard key={skill.id} title={skill.name}
            badge={<MatrixBadge dot tone={skill.progress >= 70 ? "success" : "accent"}>{skill.progress}%</MatrixBadge>}
            detail={[skill.milestone, skill.coursework && `Gap: ${skill.coursework}`].filter(Boolean).join(" · ")}>
            <ThemedInput aria-label={`${skill.name} progress`} className="skill-progress" defaultValue={skill.progress} max={100} min={0} onPointerUp={event => void skills.run(db.from("skills").update({ progress: Number(event.currentTarget.value) }).eq("id", skill.id))} onKeyUp={event => {
              if (event.key === "ArrowLeft" || event.key === "ArrowRight") void skills.run(db.from("skills").update({ progress: Number(event.currentTarget.value) }).eq("id", skill.id));
            }} type="range" />
          </DataRowCard>)}
          {!skills.rows.length && <EmptyState title="Start your skill map" description="Add a language or skill and set your next milestone." />}
        </div>
        <form className="route-inline-form" onSubmit={add("skills", skills.run)}>
          <ThemedInput aria-label="Language or skill" name="name" placeholder="Language or skill" required />
          <ThemedInput aria-label="Next milestone" name="milestone" placeholder="Next milestone" />
          <ThemedInput aria-label="Coursework gap" name="coursework" placeholder="Coursework gap" />
          <ThemedButton variant="primary">Add skill</ThemedButton>
        </form>
      </BentoPanel>

      <BentoPanel className="route-span-2" eyebrow="PUBLIC ACTIVITY" title="GitHub activity"
        actions={<ThemedButton disabled={syncing} onClick={() => void sync()} type="button">{syncing ? "Syncing…" : "Sync"}</ThemedButton>}>
        {gh.warning && <p className="route-status" role="status">{gh.warning}</p>}
        <div className="github-summary"><strong>{gh.digest?.pushes ?? 0}</strong><span>recent public pushes</span></div>
        <ActivityHeatmap className="career-route-heatmap" label="GitHub push" values={values} />
        <div className="career-repo-list">
          {highlighted.slice(0, 6).map(repo => <DataRowCard href={repo.html_url} key={repo.name} title={repo.name}
            badge={<MatrixBadge dot>{repo.language ?? "Repository"}</MatrixBadge>}
            detail={`Pushed ${repo.pushed_at ? new Date(repo.pushed_at).toLocaleDateString() : "date unavailable"}`} />)}
          {!repos.length && <EmptyState title="No repositories yet" description="Sync GitHub to load public repositories and recent activity." />}
        </div>
        <p className="route-caption">{total} public push events in the last 7 days</p>
      </BentoPanel>

      <BentoPanel className="route-span-2" eyebrow="SHOW UP & CONNECT" title="Hackathons & events"
        actions={<Link className="panel-action-link" href="/career/manage">Manage →</Link>}>
        {events.error && <p className="route-error" role="alert">{events.error}</p>}
        <div className="event-timeline">
          {events.rows.map(event => <article className="event-timeline-item" key={event.id}>
            <time>{event.starts}</time><div><h3>{event.name}</h3>
              {/^https?:\/\//.test(event.url) && <DataRowCard className="event-external-link" href={event.url} title="Open event details ↗" />}
              <div className="event-prep">{event.prep.map((item, index) => <label key={`${event.id}-${index}`}><ThemedInput checked={item.done} className="event-prep-checkbox" onChange={() => void prep(event, event.prep.map((entry, row) => row === index ? { ...entry, done: !entry.done } : entry))} type="checkbox" /><span>{item.t}</span></label>)}</div>
              <form className="route-inline-form" onSubmit={formEvent => {
                formEvent.preventDefault();
                const form = formEvent.currentTarget;
                void prep(event, [...event.prep, { t: String(new FormData(form).get("step")), done: false }]).then(() => form.reset());
              }}><ThemedInput aria-label="Preparation step" name="step" placeholder="Add a prep step" required /><ThemedButton type="submit">Add step</ThemedButton></form>
            </div>
          </article>)}
          {!events.rows.length && <EmptyState title="No events added" description="Track hackathons, meetups, conferences and prep steps." />}
        </div>
        <form className="route-inline-form" onSubmit={add("tech_events", events.run)}>
          <ThemedInput aria-label="Event name" name="name" placeholder="Event name" required />
          <ThemedInput aria-label="Event date" name="starts" type="date" required />
          <ThemedInput aria-label="Event URL" name="url" placeholder="Event link" type="url" />
          <ThemedButton variant="primary">Add event</ThemedButton>
        </form>
      </BentoPanel>

      <Handoff className="route-span-2" scope="career" refKey="career-notes" title="Career takeaways"
        task="Review my career progress and turn my notes into a few practical next actions." context={context} />
      {[
        ["repo", "Architecture review", "Review my repositories and propose a refactoring plan. Ask me for code you need."],
        ["drill", "Hackathon & interview drill", "Help with hackathon ideas and a pitch, then quiz me on data structures and algorithms."],
        ["roadmap", "Career roadmap", "Recommend CS projects that link to my coursework."],
      ].map(([key, title, task]) => <Handoff className="route-span-2" key={key} scope="career" refKey={key} title={title} task={task} context={context} />)}
    </div>
  );
}
