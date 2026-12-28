import { useState } from "react";
import { useData } from "../store";
import { useEdit } from "../forms";
import { go } from "../router";
import { Bar, Empty, Icon } from "../ui";
import { EXPENSE_CATS, today, type TxnType } from "../types";
import { balances, billPaid, debtTotals, fmt, goalSaved, heldInAccounts, monthTotals, toBase, upcomingBills } from "../lib/money";
import { addMonths, fmtMonth, relDay } from "../lib/dates";
import { TxnRow } from "./parts";
import { IncomeCard } from "./Income";
import Debts from "./Debts";
import { ekubOwed } from "../lib/ekub";

type Tab = "activity" | "income" | "accounts" | "budgets" | "bills" | "debts";
const TABS: [Tab, string][] = [["activity", "Activity"], ["income", "Income"], ["accounts", "Accounts"], ["budgets", "Budgets"], ["bills", "Bills"], ["debts", "Debts"]];

export default function Money({ tab, ym }: { tab: Tab; ym: string }) {
  const { txns, accounts, goals, me } = useData();
  const edit = useEdit();
  const m = monthTotals(txns, ym, accounts, goals, me);
  const now = today().slice(0, 7);
  const to = (t: Tab, y = ym) => go(`money/${t}/${y}`);
  return (
    <div className="money">
      <header className="page-head">
        <div>
          <h1>Money</h1>
          <p>Where it comes from, where it goes.</p>
        </div>
        <button className="btn primary" onClick={() => edit({ kind: "txn", type: "expense" })}><Icon name="plus" size={18} /> Add</button>
      </header>

      <div className="month-pick">
        <button className="icon-btn" aria-label="Previous month" onClick={() => to(tab, addMonths(ym, -1))}><Icon name="back" /></button>
        <b>{fmtMonth(ym)}</b>
        <button className="icon-btn" aria-label="Next month" disabled={ym >= now} onClick={() => to(tab, addMonths(ym, 1))}><Icon name="next" /></button>
      </div>

      <section className="sum4">
        <div className="sum in"><small>Came in</small><b>{fmt(m.income, me.base)}</b></div>
        <div className="sum out"><small>Spent</small><b>{fmt(m.expense, me.base)}</b></div>
        <div className="sum saved"><small>Saved</small><b>{fmt(m.saved, me.base)}</b></div>
        <div className={`sum left ${m.net < 0 ? "neg" : ""}`}><small>Left over</small><b>{fmt(m.net, me.base)}</b></div>
      </section>

      <nav className="tabs-inline" role="tablist">
        {TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => to(k)}>{l}</button>)}
      </nav>

      {tab === "activity" && <Activity ym={ym} />}
      {tab === "income" && <IncomeCard ym={ym} />}
      {tab === "accounts" && <Accounts />}
      {tab === "budgets" && <Budgets ym={ym} byCat={m.byCat} />}
      {tab === "bills" && <Bills />}
      {tab === "debts" && <Debts />}
    </div>
  );
}

function Activity({ ym }: { ym: string }) {
  const { txns } = useData();
  const [type, setType] = useState<TxnType | "all">("all");
  const [q, setQ] = useState("");
  const list = txns
    .filter((t) => t.date.startsWith(ym) && (type === "all" || t.type === type) && (!q || `${t.category} ${t.note ?? ""}`.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  const days = [...new Set(list.map((t) => t.date))];
  const t0 = today();
  return (
    <section className="card">
      <div className="filters">
        <span className="chips">
          {([["all", "All"], ["expense", "Spent"], ["income", "Income"], ["saving", "Saved"], ["transfer", "Moved"]] as const).map(([k, l]) => (
            <button key={k} className={`chip ${type === k ? "on" : ""}`} aria-pressed={type === k} onClick={() => setType(k)}>{l}</button>
          ))}
        </span>
        <input className="search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search notes or categories" aria-label="Search" />
      </div>
      {days.length ? days.map((d) => (
        <div key={d} className="txn-day">
          <h3>{relDay(d, t0)}</h3>
          <ul className="txns">{list.filter((t) => t.date === d).map((t) => <TxnRow key={t.id} t={t} />)}</ul>
        </div>
      )) : <Empty icon="money">Nothing here for this month yet.</Empty>}
    </section>
  );
}

function Accounts() {
  const { accounts, txns, goals, debts, me } = useData();
  const edit = useEdit();
  const bal = balances(accounts, txns, goals);
  const held = heldInAccounts(goals, txns, accounts, me);
  const live = accounts.filter((a) => !a.archived);
  const inAcc = live.reduce((s, a) => s + toBase(bal[a.id] ?? 0, a.currency, me), 0);
  const heldTotal = live.reduce((s, a) => s + toBase(held[a.id] ?? 0, a.currency, me), 0);
  const looseGoals = goals.filter((g) => g.status !== "spent" && !g.accountId).reduce((s, g) => s + toBase(Math.max(0, goalSaved(g, txns, accounts, me)), g.currency, me), 0);
  const { owed } = debtTotals(debts, txns, me);
  const owe = debtTotals(debts, txns, me).owe + ekubOwed(goals, txns, accounts, me);
  const inGoals = heldTotal + looseGoals;
  const free = inAcc - heldTotal;
  return (
    <>
      <section className="networth card">
        <div><small>Everything you have</small><b>{fmt(free + inGoals, me.base)}</b></div>
        <div className="nw-split">
          <span><i className="dot nwa" /> Free to use <b>{fmt(free, me.base)}</b></span>
          <span><i className="dot nwg" /> Saved for goals <b>{fmt(inGoals, me.base)}</b></span>
          {owe > 0 && <span>🔻 You owe <b>{fmt(owe, me.base)}</b></span>}
          {owed > 0 && <span>🔺 Owed to you <b>{fmt(owed, me.base)}</b></span>}
        </div>
        <span className="nw-bar"><i style={{ width: `${free + inGoals > 0 ? (Math.max(0, free) / (free + inGoals)) * 100 : 100}%` }} /></span>
        {(owe > 0 || owed > 0) && <p className="nw-net">After debts: <b>{fmt(free + inGoals - owe + owed, me.base)}</b></p>}
      </section>
      <div className="acc-grid">
        {live.map((a) => (
          <button key={a.id} className="acc" style={{ ["--c" as string]: a.color }} onClick={() => edit({ kind: "account", account: a })}>
            <span className="acc-type">{a.type === "mobile" ? "Mobile money" : a.type}</span>
            <b>{a.name}</b>
            <span className="acc-bal">{fmt(bal[a.id] ?? 0, a.currency)}</span>
            {held[a.id] ? <small>🫙 {fmt(held[a.id], a.currency)} saved for goals · {fmt((bal[a.id] ?? 0) - held[a.id], a.currency)} free</small>
              : a.currency !== me.base ? <small>≈ {fmt(toBase(bal[a.id] ?? 0, a.currency, me), me.base)}</small> : null}
          </button>
        ))}
        <button className="acc add" onClick={() => edit({ kind: "account" })}><Icon name="plus" /> Add account</button>
      </div>
      <p className="muted small">Tap an account to edit it. Use “Transfer” when you take cash from the ATM or move money between accounts. To keep a goal's money in a bank, edit the goal and choose “Kept in”.</p>
    </>
  );
}

function Budgets({ ym, byCat }: { ym: string; byCat: Record<string, number> }) {
  const { budgets, me } = useData();
  const edit = useEdit();
  const total = budgets.reduce((a, b) => a + b.amount, 0);
  const used = budgets.reduce((a, b) => a + (byCat[b.category] ?? 0), 0);
  const other = Object.entries(byCat).filter(([c]) => !budgets.some((b) => b.category === c));
  const isNow = ym === today().slice(0, 7);
  const dayShare = isNow ? new Date().getDate() / new Date(Number(ym.slice(0, 4)), Number(ym.slice(5)), 0).getDate() : 1;
  return (
    <section className="card">
      <div className="card-head">
        <h2>Budgets</h2>
        <button className="btn soft sm" onClick={() => edit({ kind: "budget" })}><Icon name="plus" size={16} /> Budget</button>
      </div>
      {budgets.length > 0 && (
        <div className="budget-total">
          <span><b>{fmt(used, me.base)}</b> of {fmt(total, me.base)}</span>
          <Bar value={(used / total) * 100} tone={used > total ? "over" : used > total * dayShare * 1.1 ? "warn" : "good"} />
          <small>{used <= total ? `${fmt(total - used, me.base)} left${isNow ? " this month" : ""}` : `${fmt(used - total, me.base)} over`}</small>
        </div>
      )}
      <ul className="budgets">
        {[...budgets].sort((a, b) => (byCat[b.category] ?? 0) / b.amount - (byCat[a.category] ?? 0) / a.amount).map((b) => {
          const s = byCat[b.category] ?? 0, pct = (s / b.amount) * 100;
          return (
            <li key={b.id}>
              <button onClick={() => edit({ kind: "budget", budget: b })}>
                <span className="b-head"><b>{EXPENSE_CATS[b.category]} {b.category}</b><small>{fmt(s, me.base)} / {fmt(b.amount, me.base)}</small></span>
                <Bar value={pct} tone={pct > 100 ? "over" : pct > dayShare * 110 ? "warn" : "good"} />
                <small className={pct > 100 ? "neg" : "muted"}>{pct > 100 ? `${fmt(s - b.amount, me.base)} over` : `${fmt(b.amount - s, me.base)} left`}</small>
              </button>
            </li>
          );
        })}
      </ul>
      {!budgets.length && <Empty icon="target">Set a monthly limit for the categories you want to watch, like Food or Transport.</Empty>}
      {other.length > 0 && <p className="muted small">Without a budget: {other.map(([c, v]) => `${c} ${fmt(v, me.base)}`).join(" · ")}</p>}
    </section>
  );
}

function Bills() {
  const { bills, me } = useData();
  const edit = useEdit();
  const t = today();
  const up = upcomingBills(bills, t, 40);
  const monthly = bills.filter((b) => b.every === "month").reduce((a, b) => a + toBase(b.amount, b.currency, me), 0);
  return (
    <section className="card">
      <div className="card-head">
        <h2>Bills & subscriptions</h2>
        <button className="btn soft sm" onClick={() => edit({ kind: "bill" })}><Icon name="plus" size={16} /> Bill</button>
      </div>
      {bills.length > 0 && <p className="muted">Monthly bills come to about <b>{fmt(monthly, me.base)}</b>.</p>}
      <ul className="bill-list">
        {up.map(({ bill, due, paid, late }) => (
          <li key={bill.id + due} className={late ? "late" : paid ? "paid" : ""}>
            <button className="bill-main" onClick={() => edit({ kind: "bill", bill })}>
              <span className="bill-date"><b>{Number(due.slice(8))}</b><small>{new Date(due + "T12:00").toLocaleDateString(undefined, { month: "short" })}</small></span>
              <span><b>{bill.name}</b><small>{fmt(bill.amount, bill.currency)} · {bill.every === "month" ? "monthly" : bill.every === "year" ? "yearly" : "once"} · {late ? "late" : relDay(due, t)}</small></span>
            </button>
            {paid || billPaid(bill, due) ? <span className="paid-tag"><Icon name="check" size={14} /> Paid</span> : <button className="btn primary sm" onClick={() => edit({ kind: "txn", type: "expense", billId: bill.id, date: t, due })}>Pay</button>}
          </li>
        ))}
      </ul>
      {!bills.length && <Empty icon="bill">Add rent, internet, school fees or subscriptions. They show on your calendar and remind you on the day.</Empty>}
    </section>
  );
}
