export type TodayCardTask = {
  title: string;
  kind: string;
  date: string;
  time: string | null;
};

export function buildCopilotPrompt({
  today,
  context,
  question,
  todayTasks,
  financeSummary,
}: {
  today: string;
  context: string;
  question: string;
  todayTasks: readonly TodayCardTask[];
  financeSummary?: string;
}) {
  const schedule = todayTasks.length
    ? todayTasks.map(task => {
      const time = task.time ? ` ${task.time.slice(0, 5)}` : "";
      return `- ${task.date}${time} [${task.kind}] ${task.title}`;
    }).join("\n")
    : "No open items.";

  const finances = financeSummary ? `\n\n${financeSummary}` : "";
  return `Today: ${today}\nRecords:\n${context.slice(0, 6000)}\n\nToday card events and quick captures:\n${schedule}${finances}\n\nQuestion: ${question.slice(0, 1000)}`;
}
