import type { Account, Goal, GoalKind, Settings, Txn, Wish } from "../types";
import { addMonths } from "./dates";
import { monthTotals } from "./money";

export function goalKind(g: Goal, wishes: Wish[]): GoalKind {
  if (g.ekub) return "ekub";
  if (g.kind) return g.kind;
  if (wishes.some((w) => w.goalId === g.id)) return "wish";
  if (/emergenc|rainy|safety/i.test(g.name)) return "emergency";
  if (/retire|future|pension|old age/i.test(g.name)) return "future";
  if (/trip|travel|holiday|vacation|flight|visit|tour/i.test(g.name)) return "travel";
  if (/hobby|guitar|camera|riding|swim|class|lesson|craft|paint/i.test(g.name)) return "hobby";
  return "other";
}

/** average spending per month over the last few full months (falls back to this month) */
export function avgMonthlySpend(txns: Txn[], accounts: Account[], goals: Goal[], me: Settings, today: string, months = 3) {
  const cur = today.slice(0, 7);
  const vals: number[] = [];
  for (let i = 1; i <= months; i++) { const v = monthTotals(txns, addMonths(cur, -i), accounts, goals, me).expense; if (v > 0) vals.push(v); }
  if (!vals.length) return monthTotals(txns, cur, accounts, goals, me).expense;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}
