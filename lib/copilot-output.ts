export function stripJsonCodeFence(text: string) {
  const trimmed = text.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return (match?.[1] ?? trimmed).trim();
}

type ValidationIssue = {
  code: string;
  message: string;
  path: readonly PropertyKey[];
  keys?: readonly string[];
};

const unitFieldLabels: Record<string, string> = {
  code: "Unit code",
  name: "Unit name",
  year: "Year (1-4)",
  semester: "Semester (1-2)",
};

export function unitActionValidationMessage(issues: readonly ValidationIssue[]) {
  const details = issues.map(issue => {
    if (issue.code === "unrecognized_keys" && issue.keys?.length) {
      return `unexpected field(s): ${issue.keys.join(", ")}`;
    }
    const field = issue.path[0];
    if (field === undefined) return issue.message;
    const name = unitFieldLabels[String(field)] ?? String(field);
    return `${name}: ${issue.message}`;
  });
  return `I couldn't add that unit. ${details.join("; ") || "The action did not match the required format."} Include a unit code, unit name, year (1-4), and semester (1-2).`;
}

export function actionValidationMessage(issues: readonly ValidationIssue[]) {
  const details = issues.slice(0, 8).map(issue => {
    if (issue.code === "unrecognized_keys" && issue.keys?.length) {
      return `unexpected field(s): ${issue.keys.join(", ")}`;
    }
    const field = issue.path.map(String).join(".");
    return `${field || "action"}: ${issue.message}`;
  });
  const remaining = issues.length - details.length;
  if (remaining > 0) details.push(`${remaining} more validation issue(s)`);
  return `I couldn't validate the proposed action. ${details.join("; ") || "The action did not match the required format."}`;
}
