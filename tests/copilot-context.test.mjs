import assert from "node:assert/strict";
import test from "node:test";
import { academicContext } from "../lib/ai.ts";
import { buildCopilotPrompt } from "../lib/copilot-context.ts";

test("academic context exposes dynamic assessment structure and recorded scores", () => {
  const context = academicContext([{
    code: "SMA2101",
    name: "Discrete Math",
    assessments: [],
    unit_assessments: [{
      title: "CAT 1",
      category: "cat",
      max_score: 30,
      weight: 15,
      due_date: null,
      assessment_scores: [{ score: 20 }],
    }],
  }]);

  assert.match(context, /CAT 1 \(cat, 15%, max 30, score 20\)/);
});

test("Copilot prompt includes Today-card events and quick captures", () => {
  const prompt = buildCopilotPrompt({
    today: "Friday 2026-12-25",
    context: "SMA2101 Maths: CAT tomorrow",
    question: "Help me plan the day",
    todayTasks: [
      { title: "Campus career fair", kind: "event", date: "2026-12-25", time: "09:30:00" },
      { title: "Call the library", kind: "task", date: "2026-12-25", time: null },
    ],
  });

  assert.match(prompt, /2026-12-25 09:30 \[event\] Campus career fair/);
  assert.match(prompt, /2026-12-25 \[task\] Call the library/);
  assert.match(prompt, /Question: Help me plan the day/);
});
