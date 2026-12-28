import type { Account, Goal, Settings, Txn } from "../types";

import { D, addDays, addMonths, daysInMonth } from "./dates";
import { today as todayStr } from "../types";
import { goalSaved, toBase } from "./money";

export const isEkub = (g: Goal) => !!g.ekub;
export const pot = (g: Goal) => (g.ekub ? g.ekub.amount * g.ekub.members : 0);

/** the payment day of every round, first to last */
export function rounds(g: Goal): string[] {
  const e = g.ekub; if (!e) return [];
  const out: string[] = [];
  const dom = D(e.start).getDate();
  for (let i = 0; i < e.members; i++) {
    if (e.every === "week") out.push(addDays(e.start, i * 7));
    else { const ym = addMonths(e.start.slice(0, 7), i); out.push(`${ym}-${String(Math.min(dom, daysInMonth(ym))).padStart(2, "0")}`); }
  }
  return out;
}
export const ekubDueOn = (g: Goal, day: string) => !!g.ekub && g.status !== "spent" && rounds(g).includes(day);

/** what you've paid in, what you got out, and what's left */
export function ekubState(g: Goal, txns: Txn[], accounts: Account[], me: Settings, today = todayStr()) {
  const e = g.ekub!;
  let paid = 0, got = 0, gotOn: string | undefined;
  for (const t of txns) {
    if (t.goalId !== g.id) continue;
    if (t.type === "saving") paid += t.amount;
    else if (t.type === "income") { got += t.amount; gotOn = gotOn && gotOn > t.date ? gotOn : t.date; }
  }
  const total = pot(g);
  const all = rounds(g);
  const roundsPaid = Math.min(e.members, Math.floor((paid + 0.5) / e.amount));
  const next = roundsPaid < e.members ? all[roundsPaid] : undefined; // the next round you haven't paid
  return {
    pot: total,
    paid,
    got,
    gotOn,
    received: got > 0,
    inIt: goalSaved(g, txns, accounts, me), // paid − got: below zero after an early turn means you still owe the group
    toPay: Math.max(0, total - paid),
    roundsPaid,
    next,
    late: !!next && next < today,
    last: all[all.length - 1],
    done: paid >= total - 0.5 && got > 0,
  };
}

/** after your turn, the rounds you still have to pay are money you owe the group */
export function ekubOwed(goals: Goal[], txns: Txn[], accounts: Account[], me: Settings) {
  return goals.filter((g) => g.ekub && g.status !== "spent").reduce((s, g) => s + toBase(Math.max(0, -goalSaved(g, txns, accounts, me)), g.currency, me), 0);
}
