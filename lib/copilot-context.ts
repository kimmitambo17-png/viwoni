export type TodayCardTask = {
  title: string;
  kind: string;
  date: string;
  time: string | null;
};

export type CopilotTimetableSlot = {
  unit_code: string;
  unit_name: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  venue: string | null;
  lecturer: string | null;
};

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function formatTimetable(slots: readonly CopilotTimetableSlot[]) {
  if (!slots.length) return "No active timetable slots are recorded.";

  return slots.map(slot => {
    const day = WEEKDAYS[slot.day_of_week] ?? "Unknown day";
    const venue = slot.venue?.trim() || "not listed";
    const lecturer = slot.lecturer?.trim() || "not listed";
    return `- ${day} ${slot.start_time.slice(0, 5)}-${slot.end_time.slice(0, 5)} | ${slot.unit_code} | ${slot.unit_name} | venue: ${venue} | lecturer: ${lecturer}`;
  }).join("\n");
}

export function buildCopilotPrompt({
  today,
  context,
  question,
  todayTasks,
  timetableSlots,
  financeSummary,
}: {
  today: string;
  context: string;
  question: string;
  todayTasks: readonly TodayCardTask[];
  timetableSlots: readonly CopilotTimetableSlot[];
  financeSummary?: string;
}) {
  const schedule = todayTasks.length
    ? todayTasks.map(task => {
      const time = task.time ? ` ${task.time.slice(0, 5)}` : "";
      return `- ${task.date}${time} [${task.kind}] ${task.title}`;
    }).join("\n")
    : "No open items.";

  const finances = financeSummary ? `\n\n${financeSummary}` : "";
  const timetable = formatTimetable(timetableSlots);
  return `Today: ${today}\nRecords:\n${context.slice(0, 6000)}\n\nActive timetable (times are EAT / Africa/Nairobi):\n${timetable}\n\nToday card events and quick captures:\n${schedule}${finances}\n\nQuestion: ${question.slice(0, 1000)}`;
}
