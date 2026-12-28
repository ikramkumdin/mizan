// Pieces shared by the calendar and the overview.
import { useState } from "react";
import { useData } from "../store";
import { useEdit } from "../forms";
import { Icon } from "../ui";
import { AREAS, SHOP_KINDS, catEmoji, nowIso, today, uid, type Focus, type Txn } from "../types";
import { isDoneOn, plansOn, toggleOn } from "../lib/plans";
import { billDueOn, billPaid, dayTotals, debtLeft, fmt, monthTotals, txnCur } from "../lib/money";
import { ekubDueOn, ekubState, rounds } from "../lib/ekub";
import { fmtDay, fmtTime, relDay } from "../lib/dates";
import { paidAround, paydayOn } from "../lib/income";

export function FocusList({ scope, k, title, placeholder }: { scope: Focus["scope"]; k: string; title: string; placeholder: string }) {
  const { focus, put, del } = useData();
  const [text, setText] = useState("");
  const [adding, setAdding] = useState(false);
  const list = focus.filter((f) => f.scope === scope && f.key === k).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const open = adding || scope === "day";
  return (
    <section className={`focus focus-${scope}`}>
      <div className="focus-head">
        <h3><Icon name="flag" size={16} /> {title}</h3>
        {!open && <button type="button" className="btn primary sm" onClick={() => setAdding(true)}><Icon name="plus" size={15} /> Set goal</button>}
      </div>
      {!list.length && !open && <p className="focus-empty">{placeholder}</p>}
      <ul>
        {list.map((f) => (
          <li key={f.id} className={f.done ? "done" : ""}>
            <button type="button" className={`tick ${f.done ? "on" : ""}`} aria-pressed={f.done} aria-label={`${f.done ? "Not done" : "Done"}: ${f.text}`} onClick={() => put("focus", { ...f, done: !f.done })}>{f.done && <Icon name="check" size={14} />}</button>
            <span>{f.text}</span>
            <button type="button" className="icon-btn xs" aria-label={`Remove ${f.text}`} onClick={() => del("focus", f.id)}><Icon name="x" size={14} /></button>
          </li>
        ))}
      </ul>
      {open && (
        <form onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; put("focus", { id: uid("f_"), scope, key: k, text: text.trim(), done: false, createdAt: nowIso() }); setText(""); }}>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} aria-label={placeholder} autoFocus={adding} onBlur={() => !text && setAdding(false)} />
          {text.trim() && <button className="btn soft sm">Add</button>}
        </form>
      )}
    </section>
  );
}

/** this month's money at a glance, with the latest entries */
export function MoneyOverview({ ym }: { ym: string }) {
  const { txns, accounts, goals, me } = useData();
  const m = monthTotals(txns, ym, accounts, goals, me);
  const recent = txns.filter((t) => t.date.startsWith(ym)).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).slice(0, 3);
  return (
    <section className="card money-ov">
      <div className="card-head">
        <h3>Money overview</h3>
        <a href={`#/reports/${ym}`} className="more">View report <Icon name="arrow" size={14} /></a>
      </div>
      <div className="mo-3">
        <span><Icon name="wallet" size={22} /><small>Spent</small><b className="neg">{fmt(m.expense, me.base, { short: true })}</b></span>
        <span><Icon name="up" size={22} /><small>In</small><b className="pos">{fmt(m.income, me.base, { short: true })}</b></span>
        <span><Icon name="savings" size={22} /><small>Saved</small><b className="sav">{fmt(m.saved, me.base, { short: true })}</b></span>
      </div>
      {recent.length > 0 && <ul className="txns">{recent.map((t) => <TxnRow key={t.id} t={t} showDate />)}</ul>}
    </section>
  );
}

export function txnLabel(t: Txn, names: Record<string, string>) {
  if (t.type === "saving") return `Saved · ${names[t.goalId ?? ""] ?? "goal"}`;
  if (t.type === "transfer") return `${names[t.accountId ?? ""] ?? "?"} → ${names[t.toAccountId ?? ""] ?? "?"}`;
  if (t.type === "debt") return `${t.category}${t.note ? ` · ${t.note}` : ""}`;
  return t.note ? `${t.category} · ${t.note}` : t.category;
}

export function TxnRow({ t, showDate }: { t: Txn; showDate?: boolean }) {
  const { accounts, goals, debts } = useData();
  const edit = useEdit();
  const names = Object.fromEntries([...accounts.map((a) => [a.id, a.name]), ...goals.map((g) => [g.id, `${g.emoji} ${g.name}`])]);
  const cur = txnCur(t, accounts, goals);
  const sign = t.type === "income" || (t.type === "debt" && t.flow === "in") ? 1 : t.type === "transfer" || (t.type === "debt" && !t.accountId) ? 0 : -1;
  return (
    <li>
      <button type="button" className={`txn t-${t.type}`} onClick={() => { const d = t.debtId && debts.find((x) => x.id === t.debtId); if (d) edit({ kind: "debt", debt: d }); else edit({ kind: "txn", txn: t }); }}>
        <span className="txn-ico">{t.type === "saving" ? "🫙" : t.type === "transfer" ? "⇄" : t.type === "debt" ? "🤝" : catEmoji(t.category)}</span>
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
  const { plans, put, txns, bills, accounts, goals, me, sources, lists, months, debts } = useData();
  const edit = useEdit();
  const list = plansOn(plans, day);
  const shops = lists.filter((l) => l.needBy === day && !(l.items.length && l.items.every((i) => i.done)));
  const done = list.filter((p) => isDoneOn(p, day)).length;
  const dayTx = txns.filter((t) => t.date === day).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const due = bills.filter((b) => billDueOn(b, day));
  const pays = sources.filter((s) => paydayOn(s, day));
  const dueDebts = debts.filter((d) => !d.closed && d.due === day);
  const ekubs = goals.filter((g) => g.ekub && g.status !== "spent" && (ekubDueOn(g, day) || g.ekub.turn === day));
  const tot = dayTotals(txns, day, accounts, goals, me);
  const t = today();
  return (
    <section className={`day-panel ${compact ? "compact" : ""}`} aria-label={fmtDay(day)}>
      <div className="dp-top">
        <header className="dp-head">
          <div>
            <p className="dp-rel">{relDay(day, t)}</p>
            <h2>{fmtDay(day)}</h2>
          </div>
          {list.length > 0 && <span className="dp-count" aria-label={`${done} of ${list.length} plans done`}>{done}/{list.length}</span>}
        </header>
        <FocusList scope="day" k={day} title={day === t ? "Today's focus" : "Focus"} placeholder={day === t ? "One thing that would make today great" : "Main focus for this day"} />
      </div>

      {day.slice(8) === "04" && (() => {
        const ym = day.slice(0, 7), planned = months.some((m) => m.id === ym);
        return (
          <a className={`dp-planday ${planned ? "planned" : ""}`} href={`#/month/${ym}`}>
            <span>🗓️</span>
            <span><b>Monthly planning day</b><small>{planned ? "This month is planned. See how it's going." : "Plan what's coming in, what you'll save and the big things."}</small></span>
            <Icon name="arrow" size={16} />
          </a>
        );
      })()}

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

      {shops.length > 0 && (
        <div className="dp-sec">
          <div className="dp-sec-head"><h3>Shopping</h3><a className="more" href="#/lists">All lists <Icon name="arrow" size={14} /></a></div>
          <ul className="dp-shop">
            {shops.map((l) => (
              <li key={l.id}><a href="#/lists" style={{ ["--k" as string]: SHOP_KINDS[l.kind ?? "other"].color }}>
                <span>{l.emoji}</span><b>{l.name}</b><small>{l.items.filter((i) => i.done).length}/{l.items.length} bought{l.forWho && l.forWho !== "Me" ? ` · for ${l.forWho}` : ""}</small>
              </a></li>
            ))}
          </ul>
        </div>
      )}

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
        {ekubs.length > 0 && (
          <ul className="bills-due">
            {ekubs.map((g) => {
              const st = ekubState(g, txns, accounts, me);
              const n = rounds(g).indexOf(day) + 1;
              const paidIt = n > 0 && st.roundsPaid >= n;
              const turn = g.ekub!.turn === day && !st.received;
              return (
                <li key={g.id} className={!paidIt && n > 0 && day < t ? "late" : paidIt ? "paid" : ""}>
                  <span className="pay-emoji">{turn ? "🎉" : "👥"}</span>
                  <span>
                    <b>{turn ? `Your ${g.name} turn` : `${g.name} · round ${n} of ${g.ekub!.members}`}</b>
                    <small>{turn ? `You get ${fmt(st.pot, g.currency)}` : paidIt ? "Paid ✓" : `Pay ${fmt(g.ekub!.amount, g.currency)}`}</small>
                  </span>
                  {turn ? <button className="btn primary sm" onClick={() => edit({ kind: "ekubgot", goal: g, date: day })}>I got it</button>
                    : n > 0 && !paidIt && <button className="btn primary sm" onClick={() => edit({ kind: "txn", type: "saving", goalId: g.id, date: day, preset: { amount: g.ekub!.amount, ...(g.ekub!.payFrom ? { accountId: g.ekub!.payFrom } : {}), category: "Ekub", note: `${g.name} round ${n}` } })}>Pay</button>}
                </li>
              );
            })}
          </ul>
        )}
        {dueDebts.length > 0 && (
          <ul className="bills-due">
            {dueDebts.map((d) => (
              <li key={d.id} className={day < t ? "late" : ""}>
                <span className="pay-emoji">🤝</span>
                <span><b>{d.kind === "owe" ? `Pay back ${d.who}` : `${d.who} should pay you back`}</b><small>{fmt(debtLeft(d, txns), d.currency)} left</small></span>
                <button className="btn primary sm" onClick={() => edit({ kind: "debtpay", debt: d })}>{d.kind === "owe" ? "Pay" : "Got it"}</button>
              </li>
            ))}
          </ul>
        )}
        {pays.length > 0 && (
          <ul className="bills-due paydays">
            {pays.map((s) => {
              const got = paidAround(s, txns, day);
              return (
                <li key={s.id} className={got ? "paid" : ""}>
                  <span className="pay-emoji">{s.emoji}</span>
                  <span><b>Payday · {s.name}</b><small>{fmt(s.amount, s.currency)} · {got ? "received" : day <= t ? "expected" : "coming"}</small></span>
                  {got ? <span className="paid-tag"><Icon name="check" size={14} /> In</span> : day <= t && <button className="btn primary sm" onClick={() => edit({ kind: "txn", type: "income", date: day, preset: { sourceId: s.id } })}>Record</button>}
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
