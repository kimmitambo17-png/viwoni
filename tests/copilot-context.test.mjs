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
    timetableSlots: [],
  });

  assert.match(prompt, /2026-12-25 09:30 \[event\] Campus career fair/);
  assert.match(prompt, /2026-12-25 \[task\] Call the library/);
  assert.match(prompt, /Question: Help me plan the day/);
});

test("Copilot prompt includes active EAT timetable slots and indicates when none are recorded", () => {
  const prompt = buildCopilotPrompt({
    today: "Friday 2026-12-25",
    context: "",
    question: "What lessons do I have on Monday?",
    todayTasks: [],
    timetableSlots: [
      {
        unit_code: "SMA 2100",
        unit_name: "Discrete Mathematics",
        day_of_week: 1,
        start_time: "08:00:00",
        end_time: "10:00:00",
        venue: "CLB 107",
        lecturer: "Dr. Barini",
      },
      {
        unit_code: "ICS 2107 B",
        unit_name: "Internet Technologies",
        day_of_week: 5,
        start_time: "12:00:00",
        end_time: "15:00:00",
        venue: "",
        lecturer: null,
      },
    ],
  });

  assert.match(prompt, /Active timetable \(times are EAT \/ Africa\/Nairobi\):/);
  assert.match(prompt, /Monday 08:00-10:00 \| SMA 2100 \| Discrete Mathematics \| venue: CLB 107 \| lecturer: Dr\. Barini/);
  assert.match(prompt, /Friday 12:00-15:00 \| ICS 2107 B \| Internet Technologies \| venue: not listed \| lecturer: not listed/);
  const emptyPrompt = buildCopilotPrompt({
    today: "Friday 2026-12-25",
    context: "",
    question: "Do I have any lessons at all?",
    todayTasks: [],
    timetableSlots: [],
  });
  assert.match(emptyPrompt, /No active timetable slots are recorded\./);
});
