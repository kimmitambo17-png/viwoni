import assert from "node:assert/strict";
import test from "node:test";
import { Action, CommitBody, prepare } from "../lib/actions.ts";
import { buildCopilotPrompt } from "../lib/copilot-context.ts";
import { financeContext, formatFinanceSummary, summarizeFinances } from "../lib/finance-context.ts";

const summary = summarizeFinances({
  today: "2026-12-25",
  transactions: [
    { date: "2026-12-02", amount: "12.35", category: "Food" },
    { date: "2026-12-04", amount: 8, category: "Transport" },
    { date: "2026-11-30", amount: 500, category: "Old" },
  ],
  incomes: [
    { date: "2026-12-10", amount: 100 },
    { date: "2026-11-29", amount: 900 },
  ],
  budgets: [
    { period: "month", starts: "2026-12-01", amount: 250, category: "Food" },
    { period: "semester", starts: "2026-12-01", amount: 500, category: "Other" },
  ],
  goals: [{ name: "Emergency fund", target: 1000, saved: 250, deadline: "2027-06-01" }],
});

test("finance summary is omitted unless explicitly opted in", () => {
  assert.equal(financeContext(false, summary), "");
  const context = financeContext(true, summary);

  assert.match(context, /Total spent: KES 20\.35/);
  assert.match(context, /Income: KES 100\.00/);
  assert.match(context, /Income minus expenses: KES 79\.65/);
  assert.match(context, /Food: KES 12\.35/);
  assert.match(context, /Emergency fund: 25% of KES 1000\.00/);
  assert.doesNotMatch(context, /Old|Other|transaction-id|account-id/);

  const prompt = options => buildCopilotPrompt({
    today: "Friday 2026-12-25",
    context: "Academic and career context",
    question: "Can I afford it?",
    todayTasks: [],
    ...options,
  });
  assert.doesNotMatch(prompt({}), /Opt-in aggregated finance summary/);
  assert.match(prompt({ financeSummary: context }), /Opt-in aggregated finance summary/);
});

test("finance actions produce confirmable previews for expense, income, budget, and savings target", () => {
  const data = {
    today: "2026-12-25",
    units: [],
    goals: [{ id: "goal-id", name: "Emergency fund", target: 1000, saved: 250, deadline: "2027-06-01" }],
    budgets: [{ id: "budget-id", period: "month", starts: "2026-12-01", amount: 300, category: "Food" }],
  };
  const proposals = [
    {
      type: "record_expense",
      action: { type: "record_expense", date: "2026-12-25", amount: 25.5, category: "Food" },
      line: "transactions: record KES 25.50 in Food on 2026-12-25",
    },
    {
      type: "record_income",
      action: { type: "record_income", date: "2026-12-25", amount: 500, from: "Scholarship" },
      line: "incomes: record KES 500.00 from Scholarship on 2026-12-25",
    },
    {
      type: "set_monthly_budget",
      action: { type: "set_monthly_budget", starts: "2026-12-01", amount: 450, category: "Food" },
      line: "budgets: update monthly Food budget from KES 300.00 to KES 450.00 starting 2026-12-01",
    },
    {
      type: "set_savings_target",
      action: { type: "set_savings_target", goal: "Emergency fund", target: 1500, deadline: "2027-06-01" },
      line: "goals: update Emergency fund target from KES 1000.00 to KES 1500.00 by 2027-06-01",
    },
  ];

  for (const proposal of proposals) {
    const action = Action.parse(proposal.action);
    const preview = prepare(action, data);
    assert.equal(preview.lines[0], proposal.line);
    assert.equal(CommitBody.safeParse({
      id: "00000000-0000-4000-8000-000000000001",
      action,
      lines: preview.lines,
    }).success, true);
  }
});

test("finance previews reject future records and savings targets below saved amounts", () => {
  const actionData = {
    today: "2026-12-25",
    units: [],
    budgets: [],
    goals: [{ id: "goal-id", name: "Emergency fund", target: 1000, saved: 250, deadline: "2027-06-01" }],
  };
  assert.throws(() => prepare(Action.parse({
    type: "record_expense", date: "2026-12-26", amount: 10, category: "Food",
  }), actionData), /cannot be dated in the future/);
  assert.throws(() => prepare(Action.parse({
    type: "set_savings_target", goal: "Emergency fund", target: 200, deadline: "2027-06-01",
  }), actionData), /less than the amount already saved/);
});

test("formatted finance context contains only aggregates and goal progress", () => {
  const context = formatFinanceSummary(summary);
  assert.match(context, /Expense totals by category:/);
  assert.match(context, /Monthly budget targets: Food: KES 250\.00/);
  assert.doesNotMatch(context, /accounts|transactions|payer|tags|transaction-id/);
});
