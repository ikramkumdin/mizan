import type { Account, Goal, IncomeSource, Settings, Txn } from "../types";
import { D, daysInMonth } from "./dates";
import { toBase } from "./money";

/** is this a payday for the source? (weekly uses `day` as weekday 0–6) */
export function paydayOn(s: IncomeSource, day: string) {
  if (!s.active || s.every === "irregular") return false;
  const d = D(day), last = daysInMonth(day.slice(0, 7));
  if (s.every === "week") return d.getDay() === (s.day ?? 1) % 7;
  const days = s.every === "twice" ? [s.day ?? 1, s.day2 ?? 15] : [s.day ?? 1];
  return days.some((x) => d.getDate() === Math.min(x, last));
}

export function paydaysIn(s: IncomeSource, ym: string) {
  const n = daysInMonth(ym), out: string[] = [];
  for (let i = 1; i <= n; i++) { const day = `${ym}-${String(i).padStart(2, "0")}`; if (paydayOn(s, day)) out.push(day); }
  return out;
}

/** money received from a source in a month, in the base currency */
export function receivedIn(s: IncomeSource, txns: Txn[], ym: string, accounts: Account[], me: Settings) {
  let v = 0;
  for (const t of txns) {
    if (t.type !== "income" || t.sourceId !== s.id || !t.date.startsWith(ym)) continue;
    const cur = accounts.find((a) => a.id === t.accountId)?.currency ?? "ETB";
    v += toBase(t.amount, cur, me);
  }
  return v;
}
export const expectedIn = (s: IncomeSource, ym: string, me: Settings) => (s.every === "irregular" ? 0 : paydaysIn(s, ym).length * toBase(s.amount, s.currency, me));

/** got paid on (or within a few days of) this payday? */
export function paidAround(s: IncomeSource, txns: Txn[], day: string) {
  const t0 = +D(day);
  const window = s.every === "week" ? 3 : 6;
  return txns.some((t) => t.type === "income" && t.sourceId === s.id && Math.abs(+D(t.date) - t0) <= window * 864e5);
}

/** what the saving plan puts aside from a payment (amounts in the receiving account's currency) */
export function planSplit(s: IncomeSource, received: number, goals: Goal[]) {
  return s.plan
    .map((p) => ({ ...p, goal: goals.find((g) => g.id === p.goalId), amount: Math.round(p.mode === "percent" ? (received * p.value) / 100 : p.value) }))
    .filter((p) => p.goal && p.goal.status === "active" && p.amount > 0);
}

export const planLabel = (s: IncomeSource, goals: Goal[], cur: string) =>
  s.plan.map((p) => `${p.mode === "percent" ? `${p.value}%` : `${p.value.toLocaleString()} ${cur}`} → ${goals.find((g) => g.id === p.goalId)?.name ?? "goal"}`).join(" · ");
