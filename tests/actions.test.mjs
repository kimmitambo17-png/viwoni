import test from "node:test";
import assert from "node:assert/strict";
import { Action, CommitBody, prepare } from "../lib/actions.ts";
const d = { today: "2026-12-24", goals: [], units: [{ id: "u", code: "SMA2101", name: "Maths For Science", cats: null, assessments: [] }] };
const cat = { type: "record_assessment", unit: "math for science", label: "CAT 1", score: 20, outOf: 30, date: "2026-12-24" };
test("CAT score", () => assert.equal(prepare(Action.parse(cat), d).plan.cats, 66.7));
test("impossible scores", () => { for (const score of [-1, 31]) assert.equal(Action.safeParse({ ...cat, score }).success, false); });
test("99/30 is rejected", () => assert.equal(Action.safeParse({ ...cat, score: 99, outOf: 30 }).success, false));
test("proposal can be submitted with the exact commit preview", () => {
  const action = Action.parse(cat);
  const preview = prepare(action, d);
  const commit = CommitBody.parse({
    id: "00000000-0000-4000-8000-000000000001",
    action,
    lines: preview.lines,
  });
  assert.deepEqual(prepare(commit.action, d), preview);
});
test("Monday plan", () => assert.equal(prepare(Action.parse({ type: "create_reminder_and_study_plan", title: "CAT", date: "2026-12-28", reminders: [{ title: "CAT tomorrow", date: "2026-12-27" }], blocks: [{ title: "Revise", date: "2026-12-26", time: "09:00" }] }), d).plan.tasks.length, 3));
test("HELB over-allocation", () => assert.throws(() => prepare(Action.parse({ type: "budget_and_save_income", from: "HELB", amount: 100, date: "2026-12-24", allocations: [{ category: "Food", amount: 90 }], savings: { goal: "Buffer", amount: 20 } }), d), /more than/));
