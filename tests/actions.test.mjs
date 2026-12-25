import test from "node:test";
import assert from "node:assert/strict";
import { Action, CommitBody, CommitResult, prepare } from "../lib/actions.ts";
import { stripJsonCodeFence, unitActionValidationMessage } from "../lib/copilot-output.ts";
import { appendConversation, ConversationHistorySchema, MAX_HISTORY_MESSAGES, promptInputReducer, toGeminiContents } from "../lib/conversation.ts";
import { notifyDataChanged, subscribeToDataChanges } from "../lib/data-refresh.ts";
import { applyTheme, isTheme, readSavedTheme, saveTheme, THEME_STORAGE_KEY, THEMES } from "../lib/theme.ts";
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
test("add-unit proposal produces the UI unit columns and a committed record shape", () => {
  const action = Action.parse({ type: "create_unit", year: 2, semester: 2, code: "CSC 210", name: "Algorithms" });
  const preview = prepare(action, d);
  assert.deepEqual(preview.plan, {
    year: 2, semester: 2, code: "CSC 210", name: "Algorithms",
    notes: "", target: null, assignments: null, cats: null, exam: null,
  });
  const commit = CommitBody.parse({
    id: "00000000-0000-4000-8000-000000000001",
    action,
    lines: preview.lines,
  });
  assert.equal(commit.action.type, "create_unit");
  assert.equal(CommitResult.parse({
    id: "00000000-0000-4000-8000-000000000001",
    type: "create_unit",
    records: [{ id: "unit-id", user_id: "user-id", ...preview.plan }],
  }).records.length, 1);
});
test("add unit ICS 2001 Computer Systems for Year 1 Semester 1 parses without date or marks", () => {
  const action = Action.parse({
    type: "create_unit",
    year: "Year 1",
    semester: "Semester 1",
    code: "ICS 2001",
    name: "Computer Systems",
  });
  const preview = prepare(action, { ...d, units: [] });
  assert.deepEqual(preview.plan, {
    year: 1, semester: 1, code: "ICS 2001", name: "Computer Systems",
    notes: "", target: null, assignments: null, cats: null, exam: null,
  });
  assert.match(preview.lines[0], /ICS 2001 Computer Systems \(1, semester 1\)/);
  assert.deepEqual(
    Action.parse({ type: "create_unit", year: 1, semester: 1, code: "ICS 2001", name: "Computer Systems" }),
    action,
  );
  assert.deepEqual(
    Action.parse({ type: "add_unit", year: 1, semester: 1, code: "ICS 2001", name: "Computer Systems" }),
    action,
  );
  const combinedYear = Action.parse({
    type: "create_unit",
    year: "Year 1 Semester 1",
    semester: 1,
    code: "ICS 2001",
    name: "Computer Systems",
  });
  assert.equal(combinedYear.year, 1);
});
test("unit action validation identifies fields and provider JSON fences are stripped", () => {
  const invalid = Action.safeParse({
    type: "create_unit",
    year: "Year 5",
    semester: "Semester 3",
    code: "",
    name: "",
  });
  assert.equal(invalid.success, false);
  if (!invalid.success) {
    const message = unitActionValidationMessage(invalid.error.issues);
    assert.match(message, /Unit code/);
    assert.match(message, /Unit name/);
    assert.match(message, /Year \(1-4\)/);
    assert.match(message, /Semester \(1-2\)/);
  }
  assert.deepEqual(
    JSON.parse(stripJsonCodeFence('```json\n{"reply":"Ready","action":null}\n```')),
    { reply: "Ready", action: null },
  );
});
test("conversation history keeps only the last bounded messages", () => {
  let history = [];
  for (let i = 0; i < MAX_HISTORY_MESSAGES + 2; i++) history = appendConversation(history, i % 2 ? "model" : "user", `turn ${i}`);
  assert.equal(history.length, MAX_HISTORY_MESSAGES);
  assert.equal(history[0].text, "turn 2");
  assert.equal(ConversationHistorySchema.safeParse(history).success, true);
  assert.equal(ConversationHistorySchema.safeParse([...history, { role: "user", text: "too many" }]).success, false);
  assert.deepEqual(toGeminiContents(history, "current question").at(-1), {
    role: "user",
    parts: [{ text: "current question" }],
  });
});
test("prompt input clears while submitting, remains clear on success, and restores on failure", () => {
  const initial = { value: "add a unit", submitting: false };
  const submitting = promptInputReducer(initial, { type: "begin" });
  assert.deepEqual(submitting, { value: "", submitting: true });
  assert.deepEqual(promptInputReducer(submitting, { type: "settle", succeeded: true, draft: initial.value }), { value: "", submitting: false });
  assert.deepEqual(promptInputReducer(submitting, { type: "settle", succeeded: false, draft: initial.value }), { value: "add a unit", submitting: false });
});
test("successful mutations notify active data refresh subscribers", () => {
  const target = new EventTarget();
  let refreshes = 0;
  const unsubscribe = subscribeToDataChanges(() => refreshes++, target);
  notifyDataChanged(target);
  assert.equal(refreshes, 1);
  unsubscribe();
  notifyDataChanged(target);
  assert.equal(refreshes, 1);
});
test("minimalist theme selection persists and applies without browser globals", () => {
  const values = new Map();
  const storage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  const root = { dataset: {} };
  const minimalistOption = THEMES.find(([value]) => value === "minimalist");

  assert.deepEqual(minimalistOption, ["minimalist", "Minimalist (Nothing OS)"]);
  assert.equal(isTheme("minimalist"), true);
  saveTheme(storage, "minimalist");
  applyTheme(root, readSavedTheme(storage));
  assert.equal(values.get(THEME_STORAGE_KEY), "minimalist");
  assert.equal(root.dataset.theme, "minimalist");
});
test("theme preferences fall back to the legacy key or safe default", () => {
  const values = new Map([["viwoni-theme", "nordic-frost"]]);
  const storage = { getItem: key => values.get(key) ?? null };
  assert.equal(readSavedTheme(storage), "nordic-frost");
  assert.equal(readSavedTheme({ getItem: () => "not-a-theme" }), "glass-dark");
});
test("Monday plan", () => assert.equal(prepare(Action.parse({ type: "create_reminder_and_study_plan", title: "CAT", date: "2026-12-28", reminders: [{ title: "CAT tomorrow", date: "2026-12-27" }], blocks: [{ title: "Revise", date: "2026-12-26", time: "09:00" }] }), d).plan.tasks.length, 3));
test("HELB over-allocation", () => assert.throws(() => prepare(Action.parse({ type: "budget_and_save_income", from: "HELB", amount: 100, date: "2026-12-24", allocations: [{ category: "Food", amount: 90 }], savings: { goal: "Buffer", amount: 20 } }), d), /more than/));
