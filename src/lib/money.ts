import type { Account, Bill, Currency, Debt, Goal, Settings, Txn } from "../types";
import { addDays, D, daysInMonth } from "./dates";

export function fmt(n: number, cur: Currency | string = "ETB", o: { short?: boolean; sign?: boolean } = {}) {
  const neg = n < 0, a = Math.abs(n);
  let s: string;
  if (o.short && a >= 1000) s = (a >= 1e6 ? +(a / 1e6).toFixed(1) + "M" : +(a / 1e3).toFixed(a >= 1e4 ? 0 : 1) + "k");
  else s = a.toLocaleString(undefined, { maximumFractionDigits: cur === "ETB" ? 0 : 2, minimumFractionDigits: cur === "ETB" || Number.isInteger(a) ? 0 : 2 });
  const sym = cur === "ETB" ? " ETB" : cur === "USD" ? "$" : cur === "EUR" ? "€" : cur === "GBP" ? "£" : ` ${cur}`;
  const body = sym.startsWith(" ") ? s + sym : sym + s;
  return (neg ? "−" : o.sign ? "+" : "") + body;
}
export const rate = (cur: Currency, me: Settings) => (cur === me.base ? 1 : me.rates[cur] ?? 1);
export const toBase = (amount: number, cur: Currency, me: Settings) => amount * rate(cur, me);

const accCur = (accounts: Account[], id?: string): Currency => accounts.find((a) => a.id === id)?.currency ?? "ETB";
/** the currency a transaction is written in */
export const txnCur = (t: Txn, accounts: Account[], goals: Goal[]): Currency => (t.accountId ? accCur(accounts, t.accountId) : goals.find((g) => g.id === t.goalId)?.currency ?? "ETB");

export function balances(accounts: Account[], txns: Txn[], goals: Goal[] = []) {
  const b: Record<string, number> = Object.fromEntries(accounts.map((a) => [a.id, a.opening]));
  const add = (id: string | undefined, v: number) => { if (id) b[id] = (b[id] ?? 0) + v; };
  const held = (gid?: string) => goals.find((g) => g.id === gid)?.accountId; // goal money kept in a bank account
  for (const t of txns) {
    if (t.type === "income") {
      add(t.accountId, t.amount);
      if (t.goalId) { const h = held(t.goalId); if (h && h !== t.accountId) add(h, -t.amount); } // taken out of a goal kept elsewhere
    } else if (t.type === "expense") {
      if (t.accountId) add(t.accountId, -t.amount);
      else if (t.goalId) add(held(t.goalId), -t.amount); // bought with goal money kept in the bank
    } else if (t.type === "saving") {
      const h = held(t.goalId);
      if (h) { if (h !== t.accountId) { add(t.accountId, -t.amount); add(h, t.amount); } } // moved into the goal's bank, still yours there
      else add(t.accountId, -t.amount);
    } else if (t.type === "transfer") {
      add(t.accountId, -t.amount);
      add(t.toAccountId, t.toAmount ?? t.amount);
    } else if (t.type === "debt") {
      add(t.accountId, t.flow === "in" ? t.amount : -t.amount);
    }
  }
  return b;
}

/** how much of each account is set aside for goals kept there */
export function heldInAccounts(goals: Goal[], txns: Txn[], accounts: Account[], me: Settings) {
  const h: Record<string, number> = {};
  for (const g of goals) if (g.accountId && g.status !== "spent") h[g.accountId] = (h[g.accountId] ?? 0) + Math.max(0, goalSaved(g, txns, accounts, me));
  return h;
}

/** debts: what's still open on each, in its own currency */
export function debtLeft(d: Debt, txns: Txn[]) {
  const paid = txns.filter((t) => t.type === "debt" && t.debtId === d.id && t.category !== "Started").reduce((a, t) => a + t.amount, 0);
  return Math.max(0, Math.round((d.amount - paid) * 100) / 100);
}
export function debtTotals(debts: Debt[], txns: Txn[], me: Settings) {
  let owe = 0, owed = 0;
  for (const d of debts) { if (d.closed) continue; const v = toBase(debtLeft(d, txns), d.currency, me); if (d.kind === "owe") owe += v; else owed += v; }
  return { owe, owed };
}

/** money in a goal = saved into it, minus what was spent from it (in the goal's currency) */
export function goalSaved(g: Goal, txns: Txn[], accounts: Account[], me: Settings) {
  let s = 0;
  for (const t of txns) {
    if (t.goalId !== g.id) continue;
    const cur = t.accountId ? accCur(accounts, t.accountId) : g.currency;
    const inGoal = cur === g.currency ? t.amount : toBase(t.amount, cur, me) / rate(g.currency, me);
    if (t.type === "saving") s += inGoal;
    else if (t.type === "expense" && !t.accountId) s -= inGoal; // bought with goal money
    else if (t.type === "income") s -= inGoal; // taken back out to an account
  }
  return Math.round(s * 100) / 100;
}

/** income/expense/saved per month, in the base currency */
export function monthTotals(txns: Txn[], ym: string, accounts: Account[], goals: Goal[], me: Settings) {
  let income = 0, expense = 0, saved = 0;
  const byCat: Record<string, number> = {};
  for (const t of txns) {
    if (!t.date.startsWith(ym)) continue;
    const v = toBase(t.amount, txnCur(t, accounts, goals), me);
    if (t.type === "income" && !t.goalId) income += v;
    else if (t.type === "income") saved -= v;
    else if (t.type === "expense") { expense += v; byCat[t.category] = (byCat[t.category] ?? 0) + v; if (!t.accountId) saved -= v; /* paid with goal money */ }
    else if (t.type === "saving") saved += v;
  }
  return { income, expense, saved, net: income - expense - saved, byCat };
}

export function dayTotals(txns: Txn[], day: string, accounts: Account[], goals: Goal[], me: Settings) {
  let income = 0, expense = 0, saved = 0;
  for (const t of txns) {
    if (t.date !== day) continue;
    const v = toBase(t.amount, txnCur(t, accounts, goals), me);
    if (t.type === "income" && !t.goalId) income += v; else if (t.type === "income") saved -= v; else if (t.type === "expense") { expense += v; if (!t.accountId) saved -= v; } else if (t.type === "saving") saved += v;
  }
  return { income, expense, saved };
}

/* ── bills ── */
export const billKey = (b: Bill, day: string) => (b.every === "month" ? day.slice(0, 7) : b.every === "year" ? day.slice(0, 4) : "once");
export function billDueOn(b: Bill, day: string) {
  if (b.date && day < b.date && b.every !== "month") return false;
  const d = D(day);
  if (b.every === "month") {
    if (b.date && day.slice(0, 7) < b.date.slice(0, 7)) return false;
    return d.getDate() === Math.min(b.day, daysInMonth(day.slice(0, 7)));
  }
  if (!b.date) return false;
  if (b.every === "once") return day === b.date;
  return day.slice(5) === b.date.slice(5);
}
export const billPaid = (b: Bill, day: string) => !!b.paid[billKey(b, day)];
/** bills due between from and from+days, plus unpaid ones from the last 31 days */
export function upcomingBills(bills: Bill[], from: string, days = 14) {
  const out: { bill: Bill; due: string; paid: boolean; late: boolean }[] = [];
  for (let i = -31; i <= days; i++) {
    const day = addDays(from, i);
    for (const b of bills) if (billDueOn(b, day)) {
      const paid = billPaid(b, day);
      if (i < 0 && paid) continue;
      out.push({ bill: b, due: day, paid, late: i < 0 && !paid });
    }
  }
  return out.sort((a, b) => a.due.localeCompare(b.due));
}

/** how much to put aside per month to reach a goal on time */
export function perMonth(left: number, targetDate: string | undefined, from: string) {
  if (!targetDate || left <= 0) return undefined;
  const months = Math.max(1, (D(targetDate).getFullYear() - D(from).getFullYear()) * 12 + D(targetDate).getMonth() - D(from).getMonth());
  return left / months;
}
