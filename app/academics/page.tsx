"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useUnits } from "@/components/useUnits";
import UnitAssessmentEditor, { type AssessmentDraft } from "@/components/UnitAssessmentEditor";
import { db, earnedScore, remainingWeight, type Unit } from "@/lib/db";
import BentoPanel from "@/components/ui/BentoPanel";
import DataRowCard from "@/components/ui/DataRowCard";
import EmptyState from "@/components/ui/EmptyState";
import MatrixBadge from "@/components/ui/MatrixBadge";
import ThemedButton from "@/components/ui/ThemedButton";
import ThemedInput from "@/components/ui/ThemedInput";
import ThemedSelect from "@/components/ui/ThemedSelect";
import DotProgressRing from "@/components/viz/DotProgressRing";

function SemesterPanel({ title, units }: { title: string; units: Unit[] }) {
  const scored = units.map(unit => earnedScore(unit)).filter((score): score is number => score !== null);
  const average = scored.length ? scored.reduce((sum, score) => sum + score, 0) / scored.length : 0;
  const weightRemaining = units.reduce((sum, unit) => sum + remainingWeight(unit), 0);
  return (
    <BentoPanel className="route-span-2" eyebrow="JKUAT · COURSEWORK" title={title}
      actions={<DotProgressRing label={`${title} average: ${Math.round(average)}%`} size={62} value={average} />}>
      <p className="route-caption">{units.length} courses · {weightRemaining.toFixed(0)}% assessment weight remaining</p>
      <div className="route-card-list">
        {units.map(unit => {
          const progress = earnedScore(unit);
          return <DataRowCard href={`/academics/${unit.id}`} key={unit.id}
            title={<>{unit.code} · {unit.name}</>}
            badge={<MatrixBadge dot tone={progress !== null && progress >= 70 ? "success" : "accent"}>{progress === null ? "In progress" : `${progress.toFixed(1)}% earned`}</MatrixBadge>}
            detail={`${remainingWeight(unit).toFixed(1)}% weight remaining · ${unit.topics.filter(topic => topic.done).length}/${unit.topics.length} modules covered`} />;
        })}
      </div>
    </BentoPanel>
  );
}

export default function Academics() {
  const { units = [], error, run } = useUnits();
  const [newAssessments, setNewAssessments] = useState<AssessmentDraft[]>([]);

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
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
        notes: item.notes,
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

  const terms = [...new Set(units.map(unit => `Year ${unit.year}, semester ${unit.semester}`))].sort().reverse();
  const semesterAverage = units.map(unit => earnedScore(unit)).filter((score): score is number => score !== null);
  const overall = semesterAverage.length ? semesterAverage.reduce((sum, score) => sum + score, 0) / semesterAverage.length : 0;

  return (
    <div className="route-bento-grid route-stagger">
      <BentoPanel className="route-span-full academics-overview" eyebrow="JKUAT · YOUR LEARNING" title="Academic progress"
        actions={<div className="academics-route-actions"><Link className="panel-action-link" href="/academics/timetable">Timetable →</Link><DotProgressRing label={`Overall graded progress: ${Math.round(overall)}%`} size={82} value={overall} /></div>}>
        <p className="route-caption">{units.length} courses tracked across {terms.length} semesters. Select a course to manage modules, assignments and exams.</p>
        {error && <p className="route-error" role="alert">{error}</p>}
      </BentoPanel>
      <BentoPanel className="route-span-full" eyebrow="BUILD YOUR COURSE PLAN" title="Add a unit">
        <form className="route-inline-form" onSubmit={add}>
          <label>Year<ThemedSelect name="year">{[1, 2, 3, 4].map(year => <option key={year} value={year}>Year {year}</option>)}</ThemedSelect></label>
          <label>Semester<ThemedSelect name="semester">{[1, 2].map(semester => <option key={semester} value={semester}>Semester {semester}</option>)}</ThemedSelect></label>
          <ThemedInput aria-label="Unit code" name="code" placeholder="Unit code" required />
          <ThemedInput aria-label="Unit name" name="name" placeholder="Unit name" required />
          <ThemedButton variant="primary">Add unit</ThemedButton>
        </form>
        <UnitAssessmentEditor assessments={newAssessments} onChange={setNewAssessments} />
      </BentoPanel>
      {terms.map(title => <SemesterPanel key={title} title={title} units={units.filter(unit => `Year ${unit.year}, semester ${unit.semester}` === title)} />)}
      {!units.length && <BentoPanel className="route-span-full"><EmptyState title="Your semester starts here" description="Add a course above to track marks, modules and important dates." /></BentoPanel>}
      <BentoPanel className="route-span-full" eyebrow="KEEP YOUR STUDY NOTES CLOSE" title="Course management"
        actions={<Link className="panel-action-link" href="/career/manage">Career notes →</Link>}>
        <p className="route-caption">Open a course card to edit grades, modules, past papers, notes and quick study prompts.</p>
      </BentoPanel>
    </div>
  );
}
