import type { Action } from "@/lib/actions";

export type UnitAssessmentAction = Extract<Action, { type: "configure_unit_assessments" }>;

export function unitAssessmentPreviewLines(
  unitCode: string,
  existingLine: string,
  assessments: UnitAssessmentAction["assessments"],
): string[] {
  const total = assessments.reduce((sum, item) => sum + item.weight, 0);
  return [
    `unit_assessments: replace ${unitCode} structure with ${assessments.length} assessments`,
    existingLine,
    ...assessments.map(item => {
      const dueDate = item.dueDate && item.dueDate.length === 10
        ? `${item.dueDate}T00:00:00.000Z`
        : item.dueDate;
      return `${item.title.trim()}: ${item.category}, ${item.maxScore} points, ${item.weight}%${dueDate ? `, due ${dueDate}` : ""}`;
    }),
    `Total weight: ${Number(total.toFixed(2))}%${Math.abs(total - 100) < 0.01 ? "" : " (draft; should equal 100%)"}`,
  ];
}
