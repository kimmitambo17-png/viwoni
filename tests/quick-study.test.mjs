import assert from "node:assert/strict";
import test from "node:test";
import { buildUnitStudyContext, isQuickStudyRequest, isQuickStudyResponse } from "../lib/quick-study.ts";

test("quick-study context includes the active unit, assessments, topics, and takeaways", () => {
  const context = buildUnitStudyContext({
    id: "unit-1",
    code: "ICS 2001",
    name: "Computer Systems",
    notes: "Review binary arithmetic.",
    topics: [{ id: "topic-1", title: "Number systems", done: true }],
    assessments: [{ id: "date-1", kind: "CAT", title: "CAT 1", due: "2026-12-30", plan: "" }],
    unit_assessments: [{
      id: "assessment-1",
      unit_id: "unit-1",
      title: "CAT 1",
      category: "cat",
      max_score: 30,
      weight: 15,
      due_date: null,
      order_index: 0,
      created_at: "2026-12-25T00:00:00Z",
      assessment_scores: [{ id: "score-1", user_id: "user-1", score: 20, completed: true }],
    }],
  }, [{ provider: "Claude", body: "Use place-value examples." }]);

  assert.match(context, /ICS 2001 Computer Systems/);
  assert.match(context, /CAT 1: cat, 15% weight, max 30, score 20/);
  assert.match(context, /Number systems \(covered\)/);
  assert.match(context, /Use place-value examples/);
});

test("quick-study event payload guards accept only complete payloads", () => {
  assert.equal(isQuickStudyRequest({ id: "r1", prompt: "Explain", context: "Unit context" }), true);
  assert.equal(isQuickStudyRequest({ id: "r1", prompt: "Explain" }), false);
  assert.equal(isQuickStudyResponse({ id: "r1", prompt: "Explain", response: "Here is an explanation." }), true);
  assert.equal(isQuickStudyResponse({ id: "r1", prompt: "Explain", response: 1 }), false);
});
