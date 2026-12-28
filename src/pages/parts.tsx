// Pieces shared by the calendar and the overview.
import { useState } from "react";
import { useData } from "../store";
import { useEdit } from "../forms";
import { Icon, Ring } from "../ui";
import { AREAS, catEmoji, nowIso, today, uid, type Focus, type Txn } from "../types";
import { isDoneOn, plansOn, toggleOn } from "../lib/plans";
import { billDueOn, billPaid, dayTotals, fmt, txnCur } from "../lib/money";
import { fmtDay, fmtTime, relDay } from "../lib/dates";

export function FocusList({ scope, k, title, placeholder }: { scope: Focus["scope"]; k: string; title: string; placeholder: string }) {
  const { focus, put, del } = useData();
  const [text, setText] = useState("");
  const list = focus.filter((f) => f.scope === scope && f.key === k).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return (
    <section className={`focus focus-${scope}`}>
      <h3><Icon name="flag" size={16} /> {title}</h3>
      <ul>
        {list.map((f) => (
          <li key={f.id} className={f.done ? "done" : ""}>
            <button type="button" className={`tick ${f.done ? "on" : ""}`} aria-pressed={f.done} aria-label={`${f.done ? "Not done" : "Done"}: ${f.text}`} onClick={() => put("focus", { ...f, done: !f.done })}>{f.done && <Icon name="check" size={14} />}</button>
            <span>{f.text}</span>
            <button type="button" className="icon-btn xs" aria-label={`Remove ${f.text}`} onClick={() => del("focus", f.id)}><Icon name="x" size={14} /></button>
          </li>
        ))}
      </ul>
      <form onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; put("focus", { id: uid("f_"), scope, key: k, text: text.trim(), done: false, createdAt: nowIso() }); setText(""); }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
        {text.trim() && <button className="btn soft sm">Add</button>}
      </form>
    </section>
  );
}

export function txnLabel(t: Txn, names: Record<string, string>) {
  if (t.type === "saving") return `Saved · ${names[t.goalId ?? ""] ?? "goal"}`;
  if (t.type === "transfer") return `${names[t.accountId ?? ""] ?? "?"} → ${names[t.toAccountId ?? ""] ?? "?"}`;
  return t.note ? `${t.category} · ${t.note}` : t.category;
}

export function TxnRow({ t, showDate }: { t: Txn; showDate?: boolean }) {
  const { accounts, goals } = useData();
  const edit = useEdit();
  const names = Object.fromEntries([...accounts.map((a) => [a.id, a.name]), ...goals.map((g) => [g.id, `${g.emoji} ${g.name}`])]);
  const cur = txnCur(t, accounts, goals);
  const sign = t.type === "income" ? 1 : t.type === "transfer" ? 0 : -1;
  return (
    <li>
      <button type="button" className={`txn t-${t.type}`} onClick={() => edit({ kind: "txn", txn: t })}>
        <span className="txn-ico">{t.type === "saving" ? "🫙" : t.type === "transfer" ? "⇄" : catEmoji(t.category)}</span>
        <span className="txn-main">
          <b>{txnLabel(t, names)}</b>
          <small>{showDate ? `${relDay(t.date, today())} · ` : ""}{t.accountId ? names[t.accountId] : t.goalId ? `from ${names[t.goalId]}` : ""}{t.billId ? " · bill" : ""}</small>
        </span>
        <span className="txn-amt">{sign === 0 ? fmt(t.amount, cur) : fmt(sign * t.amount, cur, { sign: sign > 0 })}</span>
      </button>
    </li>
  );
}

export function DayPanel({ day, compact }: { day: string; compact?: boolean }) {
  const { plans, put, txns, bills, accounts, goals, me } = useData();
  const edit = useEdit();
  const list = plansOn(plans, day);
  const done = list.filter((p) => isDoneOn(p, day)).length;
  const dayTx = txns.filter((t) => t.date === day).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const due = bills.filter((b) => billDueOn(b, day));
  const tot = dayTotals(txns, day, accounts, goals, me);
  const t = today();
  return (
    <section className={`day-panel ${compact ? "compact" : ""}`} aria-label={fmtDay(day)}>
      <header className="dp-head">
        <div>
          <p className="dp-rel">{relDay(day, t)}</p>
          <h2>{fmtDay(day)}</h2>
        </div>
        {list.length > 0 && <Ring value={(done / list.length) * 100} size={58} stroke={6}><small>{done}/{list.length}</small></Ring>}
      </header>

      <FocusList scope="day" k={day} title="Today's focus" placeholder={day === t ? "One thing that would make today great" : "Main focus for this day"} />

      <div className="dp-sec">
        <div className="dp-sec-head">
          <h3>Plans</h3>
          <button className="btn soft sm" onClick={() => edit({ kind: "plan", date: day })}><Icon name="plus" size={16} /> Plan</button>
        </div>
        {list.length ? (
          <ul className="plans">
            {list.map((p) => {
              const on = isDoneOn(p, day);
              const a = AREAS[p.area];
              return (
                <li key={p.id} className={on ? "done" : ""} style={{ ["--c" as string]: a.color }}>
                  <button type="button" className={`tick ${on ? "on" : ""}`} aria-pressed={on} aria-label={`${on ? "Not done" : "Done"}: ${p.title}`} onClick={() => put("plans", toggleOn(p, day))}>{on && <Icon name="check" size={14} />}</button>
                  <button type="button" className="plan" onClick={() => edit({ kind: "plan", plan: p, occurrence: day })}>
                    <span className="plan-time">{p.start ? fmtTime(p.start) : "Any time"}{p.end ? <small>{fmtTime(p.end)}</small> : null}</span>
                    <span className="plan-main">
                      <b>{p.title}</b>
                      <small>{a.emoji} {a.label}{p.repeat !== "none" && <> · <Icon name="repeat" size={12} /></>}{p.notes ? ` · ${p.notes}` : ""}</small>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : <p className="muted">Nothing planned yet. Tap “Plan” to add work, family, health or anything else.</p>}
      </div>

      <div className="dp-sec">
        <div className="dp-sec-head">
          <h3>Money</h3>
          <span className="dp-money-btns">
            <button className="btn soft sm" onClick={() => edit({ kind: "txn", type: "expense", date: day })} aria-label="Add expense"><Icon name="down" size={15} /> Spent</button>
            <button className="btn soft sm" onClick={() => edit({ kind: "txn", type: "income", date: day })} aria-label="Add income"><Icon name="up" size={15} /> Got</button>
            <button className="btn soft sm" onClick={() => edit({ kind: "txn", type: "saving", date: day })} aria-label="Save toward a goal"><Icon name="savings" size={15} /> Saved</button>
          </span>
        </div>
        {(tot.expense > 0 || tot.income > 0 || tot.saved > 0) && (
          <p className="dp-tot">
            {tot.expense > 0 && <span className="neg">Spent {fmt(tot.expense, me.base)}</span>}
            {tot.income > 0 && <span className="pos">In {fmt(tot.income, me.base)}</span>}
            {tot.saved > 0 && <span className="sav">Saved {fmt(tot.saved, me.base)}</span>}
          </p>
        )}
        {due.length > 0 && (
          <ul className="bills-due">
            {due.map((b) => {
              const paid = billPaid(b, day);
              return (
                <li key={b.id} className={paid ? "paid" : day < t ? "late" : ""}>
                  <Icon name="bill" size={18} />
                  <span><b>{b.name}</b><small>{fmt(b.amount, b.currency)} · {paid ? "paid" : day < t ? "not paid yet" : "due"}</small></span>
                  {paid ? <span className="paid-tag"><Icon name="check" size={14} /> Paid</span> : <button className="btn primary sm" onClick={() => edit({ kind: "txn", type: "expense", billId: b.id, date: t, due: day })}>Pay</button>}
                </li>
              );
            })}
          </ul>
        )}
        {dayTx.length ? <ul className="txns">{dayTx.map((x) => <TxnRow key={x.id} t={x} />)}</ul> : !due.length && <p className="muted">No money in or out.</p>}
      </div>
    </section>
  );
}
