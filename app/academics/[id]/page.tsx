"use client";

import { useParams } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import Handoff from "@/components/Handoff";
import UnitAssessmentEditor, { type AssessmentDraft } from "@/components/UnitAssessmentEditor";
import UnitQuickStudy from "@/components/UnitQuickStudy";
import { useUnits } from "@/components/useUnits";
import { db, earnedScore, remainingWeight, type Assessment } from "@/lib/db";
import BentoPanel from "@/components/ui/BentoPanel";
import DataRowCard from "@/components/ui/DataRowCard";
import EmptyState from "@/components/ui/EmptyState";
import MatrixBadge from "@/components/ui/MatrixBadge";
import ThemedButton from "@/components/ui/ThemedButton";
import ThemedInput from "@/components/ui/ThemedInput";
import ThemedSelect from "@/components/ui/ThemedSelect";
import ThemedTextarea from "@/components/ui/ThemedTextarea";
import DotProgressRing from "@/components/viz/DotProgressRing";

const tabs = ["Overview", "Modules", "Assignments", "Exams"] as const;
type CourseTab = typeof tabs[number];

export default function UnitPage() {
  const { id } = useParams<{ id: string }>();
  const { units, error, run } = useUnits();
  const [files, setFiles] = useState<string[]>([]);
  const [fileError, setFileError] = useState("");
  const [assessmentError, setAssessmentError] = useState("");
  const [assessmentDrafts, setAssessmentDrafts] = useState<AssessmentDraft[]>([]);
  const [activeTab, setActiveTab] = useState<CourseTab>("Overview");
  const [examKind, setExamKind] = useState<"CAT" | "Exam">("Exam");
  const folder = useCallback(async () => `${(await db.auth.getUser()).data.user!.id}/${id}`, [id]);
  const loadFiles = useCallback(async () => {
    const { data, error: storageError } = await db.storage.from("papers").list(await folder());
    if (storageError) setFileError(storageError.message);
    else setFiles(data?.map(file => file.name) ?? []);
  }, [folder]);
  useEffect(() => { void loadFiles(); }, [loadFiles]);

  const unit = units?.find(item => item.id === id);
  useEffect(() => {
    if (unit) {
      setAssessmentDrafts(unit.unit_assessments.map(({ id: assessmentId, title, category, max_score, weight, due_date, notes, order_index }) => ({
        id: assessmentId, title, category, max_score, weight, due_date, notes, order_index,
      })));
    }
  }, [unit]);

  if (!unit) return <p className="route-loading-text">{error || (units ? "Unit not found." : "Loading course details…")}</p>;
  const currentUnit = unit;

  const update = (values: object) => run(db.from("units").update(values).eq("id", id));

  function addAssessmentDate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    void run(db.from("assessments").insert({ ...Object.fromEntries(new FormData(form)), unit_id: id })).then(saveError => {
      if (!saveError) form.reset();
    });
  }

  function addTopic(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    void run(db.from("topics").insert({ title: String(new FormData(form).get("title")), unit_id: id })).then(saveError => {
      if (!saveError) form.reset();
    });
  }

  async function saveAssessmentSetup() {
    setAssessmentError("");
    const draftIds = new Set(assessmentDrafts.flatMap(item => item.id ? [item.id] : []));
    const writes = [
      ...(currentUnit.unit_assessments.filter(item => !draftIds.has(item.id)).length
        ? [db.from("unit_assessments").delete().in("id", currentUnit.unit_assessments.filter(item => !draftIds.has(item.id)).map(item => item.id))]
        : []),
      ...assessmentDrafts.filter(item => item.id).map(item => db.from("unit_assessments").update({
        title: item.title, category: item.category, max_score: item.max_score,
        weight: item.weight, due_date: item.due_date, notes: item.notes, order_index: item.order_index,
      }).eq("id", item.id!)),
      ...(assessmentDrafts.some(item => !item.id)
        ? [db.from("unit_assessments").insert(assessmentDrafts.filter(item => !item.id).map(item => ({
          unit_id: id, title: item.title, category: item.category, max_score: item.max_score,
          weight: item.weight, due_date: item.due_date, notes: item.notes, order_index: item.order_index,
        })))]
        : []),
    ];
    if (!currentUnit.unit_assessments.length && !assessmentDrafts.length) return;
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
    const item = currentUnit.unit_assessments.find(assessment => assessment.id === assessmentId);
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
      assessment_id: assessmentId, user_id: data.user.id, score,
      completed: completed ?? score !== null, updated_at: new Date().toISOString(),
    }, { onConflict: "assessment_id,user_id" });
    if (saveError) {
      setAssessmentError(saveError.message);
      return;
    }
    await run(Promise.resolve({ error: null }));
  }

  async function upload(file?: File) {
    if (!file) return;
    const { error: uploadError } = await db.storage.from("papers").upload(`${await folder()}/${Date.now()}-${file.name.replace(/[^\w.-]/g, "_")}`, file);
    setFileError(uploadError?.message ?? "");
    await loadFiles();
  }

  async function open(name: string) {
    const { data, error: urlError } = await db.storage.from("papers").createSignedUrl(`${await folder()}/${name}`, 60);
    if (urlError) setFileError(urlError.message);
    else if (data) window.location.assign(data.signedUrl);
  }

  const progress = earnedScore(unit);
  const visibleAssessments: Assessment[] = unit.assessments.filter(item => activeTab === "Assignments"
    ? ["assignment", "project"].includes(item.kind.toLowerCase())
    : activeTab === "Exams" ? ["cat", "exam", "test"].some(kind => item.kind.toLowerCase().includes(kind))
      : true);

  return (
    <div className="route-bento-grid route-stagger">
      <BentoPanel className="route-span-full course-heading-panel" eyebrow={`JKUAT · YEAR ${unit.year} · SEMESTER ${unit.semester}`}
        title={`${unit.code} · ${unit.name}`}
        actions={<DotProgressRing label={progress === null ? "Course progress not graded yet" : `Course grade earned: ${progress.toFixed(1)}%`} size={76} value={progress ?? 0} />}>
        <div className="course-stat-chips"><MatrixBadge dot>{progress === null ? "No marks yet" : `${progress.toFixed(1)}% earned`}</MatrixBadge><MatrixBadge dot>{remainingWeight(unit).toFixed(1)}% weight left</MatrixBadge><MatrixBadge dot>{unit.topics.filter(topic => topic.done).length}/{unit.topics.length} modules</MatrixBadge></div>
      </BentoPanel>
      {(error || fileError || assessmentError) && <p className="route-error route-span-full" role="alert">{error || fileError || assessmentError}</p>}
      <nav aria-label="Course sections" className="course-tabs route-span-full">
        {tabs.map(tab => <button aria-current={activeTab === tab ? "page" : undefined} className={activeTab === tab ? "active" : ""} key={tab} onClick={() => setActiveTab(tab)} type="button">{tab}</button>)}
      </nav>

      {activeTab === "Overview" && <>
        <BentoPanel className="route-span-full" eyebrow="ASSESSMENT WEIGHTS" title="Grade assessments">
          <UnitAssessmentEditor assessments={assessmentDrafts} onChange={setAssessmentDrafts} />
          <div className="assessment-save-bar">
            <ThemedButton className="mt-3" onClick={() => void saveAssessmentSetup()} type="button" variant="primary">Save assessment setup</ThemedButton>
          </div>
          <div className="course-assessment-list">
            {unit.unit_assessments.map(item => {
              const score = item.assessment_scores[0];
              return <DataRowCard key={item.id} title={item.title} detail={`${item.weight}% weight · max ${item.max_score}`} badge={<MatrixBadge>{item.category}</MatrixBadge>}>
                <label className="course-inline-control">Score
                  <ThemedInput className="course-score-input" type="number" min="0" max={item.max_score} step="any" defaultValue={score?.score ?? ""} onBlur={event => void saveScore(item.id, event.currentTarget.value)} />
                </label>
                <label className="course-inline-control"><ThemedInput type="checkbox" checked={score?.completed ?? false} onChange={event => void saveScore(item.id, score?.score?.toString() ?? "", event.currentTarget.checked)} /> Completed</label>
              </DataRowCard>;
            })}
          </div>
        </BentoPanel>
        <BentoPanel className="route-span-2" eyebrow="COURSE MATERIALS" title="Past papers & notes">
          <div className="route-card-list">{files.map(file => <DataRowCard key={file} title={file} actions={<ThemedButton onClick={() => void open(file)} type="button">Open</ThemedButton>} />)}</div>
          {!files.length && <EmptyState title="No course files yet" description="Upload past papers and notes to keep them with this course." />}
          <label className="file-upload-field">Upload a paper or image<ThemedInput accept="application/pdf,image/*" type="file" onChange={event => void upload(event.currentTarget.files?.[0])} /></label>
          <label className="course-notes-field">Course notes<ThemedTextarea className="course-notes" defaultValue={unit.notes} onBlur={event => void update({ notes: event.target.value })} placeholder="Course notes…" /></label>
        </BentoPanel>
        <BentoPanel className="route-span-full" eyebrow="STUDY SUPPORT" title="Study elsewhere">
          <Handoff scope="academics" refKey={unit.id} title={`${unit.code} ${unit.name}`}
            task="Help me prepare for my next CAT or exam. Quiz me on weak topics. I will attach past papers myself."
            context={`Topics:\n${unit.topics.map(topic => `- ${topic.title} (${topic.done ? "covered" : "not covered"})`).join("\n")}\nDates:\n${unit.assessments.map(item => `- ${item.kind} ${item.due}`).join("\n")}\nNotes:\n${unit.notes}`} />
          <div className="course-resource-links"><DataRowCard href="https://notebooklm.google.com" title="NotebookLM ↗" /><DataRowCard href="https://claude.ai" title="Claude ↗" /><DataRowCard href="https://gemini.google.com" title="Gemini ↗" /></div>
        </BentoPanel>
      </>}

      {activeTab === "Modules" && <>
        <BentoPanel className="route-span-2" eyebrow="LEARNING CHECKLIST" title="Modules">
          {unit.topics.map(topic => <DataRowCard key={topic.id} title={topic.title} badge={<MatrixBadge dot tone={topic.done ? "success" : "default"}>{topic.done ? "Covered" : "To study"}</MatrixBadge>}
            actions={<ThemedInput aria-label={`Mark ${topic.title} covered`} type="checkbox" checked={topic.done} onChange={event => void run(db.from("topics").update({ done: event.target.checked }).eq("id", topic.id))} />} />)}
          {!unit.topics.length && <EmptyState title="No modules added" description="Add topics below to track your course coverage." />}
          <form className="route-inline-form" onSubmit={addTopic}><ThemedInput aria-label="Module name" name="title" placeholder="Module or topic" required /><ThemedButton variant="primary">Add module</ThemedButton></form>
        </BentoPanel>
        <UnitQuickStudy unit={unit} />
      </>}

      {(activeTab === "Assignments" || activeTab === "Exams") && <BentoPanel className="route-span-full" eyebrow="ASSESSMENT CALENDAR" title={activeTab}>
        <div className="route-card-list">{visibleAssessments.map(item => <DataRowCard key={item.id} title={item.title} detail={`${item.due} · ${item.plan}`} badge={<MatrixBadge dot>{item.kind}</MatrixBadge>} />)}</div>
        {!visibleAssessments.length && <EmptyState title={`No ${activeTab.toLowerCase()} scheduled`} description="Add the next important date below." />}
        <form className="route-inline-form" onSubmit={addAssessmentDate}>
          {activeTab === "Exams"
            ? <ThemedSelect aria-label="Assessment type" name="kind" value={examKind} onChange={event => setExamKind(event.currentTarget.value as "CAT" | "Exam")}><option>Exam</option><option>CAT</option></ThemedSelect>
            : <ThemedSelect aria-label="Assessment type" name="kind" defaultValue="Assignment"><option>Assignment</option><option>Project</option></ThemedSelect>}
          <ThemedInput aria-label="Assessment title" name="title" placeholder="Title" required />
          <ThemedInput aria-label="Due date" name="due" type="date" required />
          <ThemedInput aria-label="Preparation plan" name="plan" placeholder="Prep plan" />
          <ThemedButton variant="primary">Add date</ThemedButton>
        </form>
      </BentoPanel>}
    </div>
  );
}
