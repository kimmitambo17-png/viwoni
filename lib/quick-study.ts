import type { Unit } from "@/lib/db";

export const QUICK_STUDY_REQUEST_EVENT = "viwoni:quick-study-request";
export const QUICK_STUDY_RESPONSE_EVENT = "viwoni:quick-study-response";

export type QuickStudyRequest = {
  id: string;
  prompt: string;
  context: string;
};

export type QuickStudyResponse = {
  id: string;
  prompt: string;
  response: string;
};

export function dispatchQuickStudyRequest(request: QuickStudyRequest): void {
  window.dispatchEvent(new CustomEvent(QUICK_STUDY_REQUEST_EVENT, { detail: request }));
}

export function isQuickStudyRequest(value: unknown): value is QuickStudyRequest {
  if (typeof value !== "object" || value === null) return false;
  return "id" in value && typeof value.id === "string"
    && "prompt" in value && typeof value.prompt === "string"
    && "context" in value && typeof value.context === "string";
}

export function isQuickStudyResponse(value: unknown): value is QuickStudyResponse {
  if (typeof value !== "object" || value === null) return false;
  return "id" in value && typeof value.id === "string"
    && "prompt" in value && typeof value.prompt === "string"
    && "response" in value && typeof value.response === "string";
}

export function buildUnitStudyContext(
  unit: Unit,
  takeaways: readonly { provider: string; body: string }[],
): string {
  const assessments = unit.unit_assessments.map(item => {
    const score = item.assessment_scores.find(entry => entry.score !== null)?.score;
    return `- ${item.title}: ${item.category}, ${item.weight}% weight, max ${item.max_score}${score == null ? "" : `, score ${score}`}`;
  });
  const dates = unit.assessments.map(item => `- ${item.kind}: ${item.title} (${item.due})`);
  const topics = unit.topics.map(item => `- ${item.title}${item.done ? " (covered)" : ""}`);
  const notes = unit.notes?.trim() || "None";
  const savedTakeaways = takeaways.slice(-8).map(item =>
    `- ${item.provider}: ${item.body.slice(0, 400)}`,
  );
  return [
    `Unit: ${unit.code} ${unit.name}`,
    `Grade assessments:\n${assessments.join("\n") || "- Not configured"}`,
    `Upcoming/scheduled items:\n${dates.join("\n") || "- None"}`,
    `Topics:\n${topics.join("\n") || "- None"}`,
    `Unit notes:\n${notes}`,
    `Previous takeaways:\n${savedTakeaways.join("\n") || "- None"}`,
  ].join("\n\n").slice(0, 3500);
}
