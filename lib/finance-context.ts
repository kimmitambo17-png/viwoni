export type FinanceTransaction = { date: string; amount: number | string; category: string };
export type FinanceIncome = { date: string; amount: number | string };
export type FinanceBudget = { period: string; starts: string; amount: number | string; category: string };
export type FinanceGoal = { name: string; target: number | string; saved: number | string; deadline: string };

export type FinanceSummary = {
  month: string;
  spentCents: number;
  incomeCents: number;
  categories: { category: string; amountCents: number }[];
  budgets: { category: string; amountCents: number }[];
  goals: { name: string; targetCents: number; savedCents: number; deadline: string }[];
};

function cents(value: number | string) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) throw new Error("Finance data contains an invalid amount.");
  return Math.round(amount * 100);
}

function inRange(date: string, start: string, end: string) {
  return date >= start && date <= end;
}

export function summarizeFinances({
  today,
  transactions,
  incomes,
  budgets,
  goals,
}: {
  today: string;
  transactions: readonly FinanceTransaction[];
  incomes: readonly FinanceIncome[];
  budgets: readonly FinanceBudget[];
  goals: readonly FinanceGoal[];
}): FinanceSummary {
  const month = today.slice(0, 7);
  const start = `${month}-01`;
  const monthlyTransactions = transactions.filter(row => inRange(row.date, start, today));
  const monthlyIncomes = incomes.filter(row => inRange(row.date, start, today));
  const categories = new Map<string, number>();

  for (const transaction of monthlyTransactions) {
    categories.set(
      transaction.category,
      (categories.get(transaction.category) ?? 0) + cents(transaction.amount),
    );
  }

  return {
    month,
    spentCents: monthlyTransactions.reduce((sum, row) => sum + cents(row.amount), 0),
    incomeCents: monthlyIncomes.reduce((sum, row) => sum + cents(row.amount), 0),
    categories: [...categories]
      .map(([category, amountCents]) => ({ category, amountCents }))
      .sort((a, b) => b.amountCents - a.amountCents || a.category.localeCompare(b.category)),
    budgets: budgets
      .filter(row => row.period === "month" && row.starts.startsWith(`${month}-`))
      .map(row => ({ category: row.category || "overall", amountCents: cents(row.amount) }))
      .sort((a, b) => a.category.localeCompare(b.category)),
    goals: goals.map(goal => ({
      name: goal.name,
      targetCents: cents(goal.target),
      savedCents: cents(goal.saved),
      deadline: goal.deadline,
    })),
  };
}

function money(amountCents: number) {
  return `KES ${(amountCents / 100).toFixed(2)}`;
}

export function formatFinanceSummary(summary: FinanceSummary) {
  const categories = summary.categories.length
    ? summary.categories.map(row => `${row.category}: ${money(row.amountCents)}`).join("; ")
    : "none";
  const budgets = summary.budgets.length
    ? summary.budgets.map(row => `${row.category}: ${money(row.amountCents)}`).join("; ")
    : "none";
  const goals = summary.goals.length
    ? summary.goals.map(goal => {
      const progress = goal.targetCents > 0
        ? Math.min(100, Math.round(goal.savedCents / goal.targetCents * 100))
        : 0;
      return `${goal.name}: ${progress}% of ${money(goal.targetCents)} saved by ${goal.deadline}`;
    }).join("; ")
    : "none";

  return [
    `Month: ${summary.month}`,
    `Total spent: ${money(summary.spentCents)}`,
    `Income: ${money(summary.incomeCents)}`,
    `Income minus expenses: ${money(summary.incomeCents - summary.spentCents)}`,
    `Expense totals by category: ${categories}`,
    `Monthly budget targets: ${budgets}`,
    `Savings target progress: ${goals}`,
  ].join("\n");
}

export function financeContext(includeFinances: boolean, summary?: FinanceSummary) {
  return includeFinances && summary
    ? `Opt-in aggregated finance summary:\n${formatFinanceSummary(summary)}`
    : "";
}
