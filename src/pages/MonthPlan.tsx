import { useMemo, useState } from "react";
import { useData } from "../store";
import { rounds } from "../lib/ekub";
import { go } from "../router";
import { Bar, Empty, Icon } from "../ui";
import { nowIso, today, uid, type MonthPlan as MP } from "../types";
import { billDueOn, fmt, goalSaved, perMonth, rate, toBase } from "../lib/money";
import { expectedIn, receivedIn, planSplit } from "../lib/income";
import { addMonths, daysInMonth, fmtDay, fmtMonth } from "../lib/dates";

const num = (s: string) => Number(String(s).replace(/[, ]/g, "")) || 0;
const monthName = (ym: string) => fmtMonth(ym).split(" ")[0];

/** bills due in a month, in the base currency */
function billsIn(ym: string, bills: ReturnType<typeof useData>["bills"], me: ReturnType<typeof useData>["me"]) {
  let v = 0; const n = daysInMonth(ym);
  for (let i = 1; i <= n; i++) { const d = `${ym}-${String(i).padStart(2, "0")}`; for (const b of bills) if (billDueOn(b, d)) v += toBase(b.amount, b.currency, me); }
  return v;
}

export default function MonthPlanPage({ ym }: { ym: string }) {
  const { months } = useData();
  const plan = months.find((m) => m.id === ym);
  const [editing, setEditing] = useState(!plan);
  const now = today().slice(0, 7);
  const nav = (y: string) => go(`month/${y}`);
  return (
    <div className="mplan">
      <header className="page-head">
        <div>
          <p className="eyebrow-dark">Monthly plan</p>
          <h1>{fmtMonth(ym)}</h1>
          <p>{editing ? "What's coming in, what you'll save, and the big things. Two minutes, every 4th of the month." : "Your plan against what's really happening."}</p>
        </div>
        <span className="cal-nav">
          <button className="icon-btn" aria-label="Previous month" onClick={() => nav(addMonths(ym, -1))}><Icon name="back" /></button>
          <button className="icon-btn" aria-label="Next month" disabled={ym > now} onClick={() => nav(addMonths(ym, 1))}><Icon name="next" /></button>
        </span>
      </header>
      {editing || !plan ? <PlanEditor ym={ym} plan={plan} done={() => setEditing(false)} /> : <PlanProgress plan={plan} edit={() => setEditing(true)} />}
    </div>
  );
}

function PlanEditor({ ym, plan, done }: { ym: string; plan?: MP; done: () => void }) {
  const { sources, goals, txns, accounts, bills, me, put, putMany, plans, wishes } = useData();
  const active = goals.filter((g) => g.status === "active");
  const draft = useMemo<MP>(() => {
    if (plan) return plan;
    const income = sources.filter((s) => s.active && expectedIn(s, ym, me) > 0).map((s) => ({ id: uid("in"), label: `${s.emoji} ${s.name}`, amount: Math.round(expectedIn(s, ym, me)), sourceId: s.id }));
    const fromPlans: Record<string, number> = {};
    for (const s of sources.filter((x) => x.active && x.every !== "irregular")) {
      const acc = accounts.find((a) => a.id === s.accountId);
      const accCur = acc?.currency ?? me.base;
      const perPay = toBase(s.amount, s.currency, me) / rate(accCur, me); // one payment, in the account's currency
      const pays = Math.max(1, Math.round(expectedIn(s, ym, me) / Math.max(1, toBase(s.amount, s.currency, me))));
      for (const p of planSplit(s, perPay, goals)) {
        const g = p.goal!;
        const inGoal = (toBase(p.amount, accCur, me) / rate(g.currency, me)) * pays;
        fromPlans[p.goalId] = (fromPlans[p.goalId] ?? 0) + inGoal;
      }
    }
    const saves = active.map((g) => {
      const left = Math.max(0, g.target - goalSaved(g, txns, accounts, me));
      const need = perMonth(left, g.targetDate, `${ym}-01`);
      void need;
      const ekubRounds = g.ekub ? rounds(g).filter((d) => d.startsWith(ym)).length * g.ekub.amount : 0; // ekub payments due this month
      return { goalId: g.id, amount: Math.round(Math.max(fromPlans[g.id] ?? 0, ekubRounds)) };
    });
    return { id: ym, income, saves, big: [], createdAt: nowIso(), updatedAt: nowIso() };
  }, [plan, ym, sources, goals, txns, accounts, me, active]);
  const [inc, setInc] = useState(draft.income.map((r) => ({ ...r, v: String(r.amount || "") })));
  const [sav, setSav] = useState(active.map((g) => ({ goalId: g.id, v: String(draft.saves.find((s) => s.goalId === g.id)?.amount || "") })));
  const [big, setBig] = useState(draft.big.map((b) => ({ ...b, v: b.amount ? String(b.amount) : "" })));
  const [note, setNote] = useState(draft.note ?? "");
  const billTotal = billsIn(ym, bills, me);
  const inTotal = inc.reduce((a, r) => a + num(r.v), 0);
  const saveTotal = sav.reduce((a, r) => { const g = goals.find((x) => x.id === r.goalId); return a + (g ? toBase(num(r.v), g.currency, me) : 0); }, 0);
  const bigTotal = big.reduce((a, r) => a + num(r.v), 0);
  const left = inTotal - saveTotal - billTotal - bigTotal;
  const days = daysInMonth(ym);
  const wishFor = (gid: string) => wishes.find((w) => w.goalId === gid);
  const needOf = (g: (typeof goals)[number]) => { const n = perMonth(Math.max(0, g.target - goalSaved(g, txns, accounts, me)), g.targetDate, `${ym}-01`); return n ? Math.ceil(n) : undefined; };

  const save = async () => {
    const t = nowIso();
    const bigRows = big.filter((b) => b.title.trim()).map((b) => ({ id: b.id, title: b.title.trim(), amount: num(b.v) || undefined, date: b.date || undefined, done: b.done, planId: b.planId }));
    // big things with a date go on the calendar
    const ops: { col: "plans" | "months"; d: never }[] = [];
    for (const b of bigRows) {
      if (!b.date) continue;
      const pid = b.planId ?? uid("p_");
      const existing = plans.find((p) => p.id === pid);
      b.planId = pid;
      ops.push({ col: "plans", d: { ...(existing ?? { done: false, repeat: "none", createdAt: t }), id: pid, title: b.title + (b.amount ? ` (${fmt(b.amount, me.base)})` : ""), date: b.date, area: "money" } as never });
    }
    const next: MP = { id: ym, income: inc.filter((r) => r.label.trim() || num(r.v)).map((r) => ({ id: r.id, label: r.label.trim() || "Income", amount: num(r.v), sourceId: r.sourceId })), saves: sav.filter((r) => num(r.v) > 0).map((r) => ({ goalId: r.goalId, amount: num(r.v) })), big: bigRows, note: note.trim() || undefined, createdAt: plan?.createdAt ?? t, updatedAt: t };
    ops.push({ col: "months", d: next as never });
    await putMany(ops);
    if (!plans.some((p) => p.title === "Plan my month" && p.repeat === "monthly")) {
      await put("plans", { id: uid("p_"), title: "Plan my month", date: `${ym}-04`, area: "money", repeat: "monthly", done: false, notes: "Open MIZAN → Monthly plan", createdAt: t });
    }
    done();
  };

  return (
    <div className="mp-grid">
      <div className="mp-steps">
        <section className="card mp-step">
          <h2><span className="mp-n">1</span> Money coming in</h2>
          <p className="muted small">From your income sources. Change the amounts if this month is different, or add one-off money.</p>
          <ul className="mp-rows">
            {inc.map((r, i) => (
              <li key={r.id}>
                <input className="mp-label" value={r.label} onChange={(e) => setInc(inc.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} placeholder="e.g. Salary, a client, a gift" aria-label="What" />
                <span className="amount-in sm"><input inputMode="decimal" value={r.v} onChange={(e) => setInc(inc.map((x, j) => (j === i ? { ...x, v: e.target.value } : x)))} placeholder="0" aria-label={`Amount for ${r.label}`} /><em>{me.base}</em></span>
                <button type="button" className="icon-btn xs" aria-label="Remove" onClick={() => setInc(inc.filter((_, j) => j !== i))}><Icon name="x" size={14} /></button>
              </li>
            ))}
          </ul>
          <button type="button" className="btn soft sm" onClick={() => setInc([...inc, { id: uid("in"), label: "", amount: 0, v: "" }])}><Icon name="plus" size={15} /> Add income</button>
        </section>

        <section className="card mp-step">
          <h2><span className="mp-n">2</span> What I'll save</h2>
          <p className="muted small">How much goes into each goal this month. Suggestions come from your saving plans and target dates.</p>
          {active.length ? (
            <ul className="mp-rows">
              {sav.map((r, i) => {
                const g = goals.find((x) => x.id === r.goalId)!; const w = wishFor(g.id);
                return (
                  <li key={r.goalId}>
                    <span className="mp-goal">{w?.image ? <img className="mp-gi" src={w.image} alt="" /> : <span className="mp-gi">{g.emoji}</span>}<span className="mp-gt"><b>{g.name}</b>{needOf(g) ? <small>Needs {fmt(needOf(g)!, g.currency)}/month to be on time <button type="button" className="link" onClick={() => setSav(sav.map((x, j) => (j === i ? { ...x, v: String(needOf(g)) } : x)))}>Use</button></small> : null}</span></span>
                    <span className="amount-in sm"><input inputMode="decimal" value={r.v} onChange={(e) => setSav(sav.map((x, j) => (j === i ? { ...x, v: e.target.value } : x)))} placeholder="0" aria-label={`Save into ${g.name}`} /><em>{g.currency}</em></span>
                  </li>
                );
              })}
            </ul>
          ) : <Empty icon="savings">No savings goals yet. <a className="link" href="#/savings">Start one</a>, such as an emergency fund.</Empty>}
        </section>

        <section className="card mp-step">
          <h2><span className="mp-n">3</span> Big things this month</h2>
          <p className="muted small">Trips, events, school fees, a big purchase. Give one a date and it goes on your calendar.</p>
          <ul className="mp-rows big">
            {big.map((r, i) => (
              <li key={r.id}>
                <input className="mp-label" value={r.title} onChange={(e) => setBig(big.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} placeholder="e.g. Trip to Omo, Wedding, Laptop repair" aria-label="What" />
                <span className="amount-in sm"><input inputMode="decimal" value={r.v} onChange={(e) => setBig(big.map((x, j) => (j === i ? { ...x, v: e.target.value } : x)))} placeholder="Cost" aria-label="Cost" /><em>{me.base}</em></span>
                <input type="date" className="mp-date" value={r.date ?? ""} min={`${ym}-01`} max={`${ym}-${days}`} onChange={(e) => setBig(big.map((x, j) => (j === i ? { ...x, date: e.target.value } : x)))} aria-label="Date" />
                <button type="button" className="icon-btn xs" aria-label="Remove" onClick={() => setBig(big.filter((_, j) => j !== i))}><Icon name="x" size={14} /></button>
              </li>
            ))}
          </ul>
          <button type="button" className="btn soft sm" onClick={() => setBig([...big, { id: uid("bg"), title: "", done: false, v: "" }])}><Icon name="plus" size={15} /> Add a big thing</button>
          <label className="f mp-note">A note for this month (optional)<textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Spend less on eating out; finish the course" /></label>
        </section>
      </div>

      <aside className="card mp-sum">
        <h2>{monthName(ym)} at a glance</h2>
        <dl>
          <div><dt>Coming in</dt><dd className="pos">{fmt(inTotal, me.base)}</dd></div>
          <div><dt>Saving</dt><dd className="sav">− {fmt(saveTotal, me.base)}</dd></div>
          <div><dt>Bills</dt><dd>− {fmt(billTotal, me.base)}</dd></div>
          <div><dt>Big things</dt><dd>− {fmt(bigTotal, me.base)}</dd></div>
          <div className="mp-left"><dt>Left for everyday life</dt><dd className={left < 0 ? "neg" : ""}>{fmt(left, me.base)}</dd></div>
        </dl>
        {left >= 0 ? <p className="muted small">About <b>{fmt(left / days, me.base)}</b> a day for food, transport and the rest.</p>
          : <p className="neg small">This plan spends more than comes in. Save a little less this month, or move a big thing.</p>}
        {inTotal > 0 && <p className="muted small">You're saving <b>{Math.round((saveTotal / inTotal) * 100)}%</b> of what comes in.</p>}
        <button className="btn primary" onClick={save}><Icon name="check" size={18} /> Save my plan</button>
        {plan && <button className="btn ghost" onClick={done}>Cancel</button>}
      </aside>
    </div>
  );
}

function PlanProgress({ plan, edit }: { plan: MP; edit: () => void }) {
  const { sources, txns, accounts, goals, bills, me, put, wishes } = useData();
  const ym = plan.id;
  const plannedIn = plan.income.reduce((a, r) => a + r.amount, 0);
  const gotSrc = (sid?: string) => { const s = sources.find((x) => x.id === sid); return s ? receivedIn(s, txns, ym, accounts, me) : 0; };
  const otherIn = txns.filter((t) => t.type === "income" && !t.goalId && !t.sourceId && t.date.startsWith(ym)).reduce((a, t) => a + toBase(t.amount, accounts.find((c) => c.id === t.accountId)?.currency ?? "ETB", me), 0);
  const gotIn = plan.income.filter((r) => r.sourceId).reduce((a, r) => a + gotSrc(r.sourceId), 0) + otherIn;
  const savedTo = (gid: string) => txns.filter((t) => t.type === "saving" && t.goalId === gid && t.date.startsWith(ym)).reduce((a, t) => {
    const g = goals.find((x) => x.id === gid)!; const cur = accounts.find((c) => c.id === t.accountId)?.currency ?? g.currency;
    return a + (cur === g.currency ? t.amount : toBase(t.amount, cur, me) / rate(g.currency, me));
  }, 0);
  const bigDone = plan.big.filter((b) => b.done).length;
  const t = today();
  const daysLeft = ym === t.slice(0, 7) ? daysInMonth(ym) - Number(t.slice(8)) + 1 : 0;
  return (
    <div className="mp-grid">
      <div className="mp-steps">
        <section className="card mp-step">
          <div className="card-head"><h2><Icon name="up" /> Coming in</h2><span className="mp-big">{fmt(gotIn, me.base)} <small>of {fmt(plannedIn, me.base)}</small></span></div>
          <Bar value={plannedIn ? (gotIn / plannedIn) * 100 : 0} tone="good" />
          <ul className="mp-prog">
            {plan.income.map((r) => {
              const got = r.sourceId ? gotSrc(r.sourceId) : 0;
              return <li key={r.id}><span>{r.label}</span><span className="mp-pv">{r.sourceId ? <>{fmt(got, me.base, { short: true })} / </> : null}{fmt(r.amount, me.base, { short: true })}{r.sourceId && got >= r.amount * 0.97 ? " ✓" : ""}</span></li>;
            })}
          </ul>
        </section>
        <section className="card mp-step">
          <div className="card-head"><h2><Icon name="savings" /> Saving</h2></div>
          {plan.saves.length ? (
            <ul className="mp-prog save">
              {plan.saves.map((s) => {
                const g = goals.find((x) => x.id === s.goalId); if (!g) return null;
                const v = savedTo(g.id), w = wishes.find((x) => x.goalId === g.id);
                return (
                  <li key={s.goalId}>
                    <span className="mp-goal">{w?.image ? <img className="mp-gi" src={w.image} alt="" /> : <span className="mp-gi">{g.emoji}</span>}<b>{g.name}</b></span>
                    <span className="mp-pv">{fmt(v, g.currency, { short: true })} / {fmt(s.amount, g.currency, { short: true })}{v >= s.amount ? " ✓" : ""}</span>
                    <Bar value={(v / s.amount) * 100} tone={v >= s.amount ? "good" : undefined} />
                  </li>
                );
              })}
            </ul>
          ) : <p className="muted">No saving planned this month.</p>}
        </section>
        <section className="card mp-step">
          <div className="card-head"><h2><Icon name="flag" /> Big things</h2><span className="mp-big">{bigDone}/{plan.big.length}</span></div>
          {plan.big.length ? (
            <ul className="mp-big-list">
              {plan.big.map((b) => (
                <li key={b.id} className={b.done ? "done" : ""}>
                  <button type="button" className={`tick ${b.done ? "on" : ""}`} aria-pressed={b.done} aria-label={`${b.done ? "Not done" : "Done"}: ${b.title}`} onClick={() => put("months", { ...plan, big: plan.big.map((x) => (x.id === b.id ? { ...x, done: !x.done } : x)), updatedAt: nowIso() })}>{b.done && <Icon name="check" size={14} />}</button>
                  <span><b>{b.title}</b><small>{b.date ? fmtDay(b.date, { weekday: "short", day: "numeric", month: "short" }) : "This month"}{b.amount ? ` · ${fmt(b.amount, me.base)}` : ""}</small></span>
                </li>
              ))}
            </ul>
          ) : <p className="muted">Nothing big planned.</p>}
          {plan.note && <p className="mp-notep">📝 {plan.note}</p>}
        </section>
      </div>
      <aside className="card mp-sum">
        <h2>How {monthName(ym)} is going</h2>
        <dl>
          <div><dt>Came in</dt><dd className="pos">{fmt(gotIn, me.base)}</dd></div>
          <div><dt>Saved</dt><dd className="sav">{fmt(plan.saves.reduce((a, s) => { const g = goals.find((x) => x.id === s.goalId); return a + (g ? toBase(savedTo(g.id), g.currency, me) : 0); }, 0), me.base)} <small>of {fmt(plan.saves.reduce((a, s) => { const g = goals.find((x) => x.id === s.goalId); return a + (g ? toBase(s.amount, g.currency, me) : 0); }, 0), me.base)}</small></dd></div>
          <div><dt>Bills this month</dt><dd>{fmt(billsIn(ym, bills, me), me.base)}</dd></div>
          {daysLeft > 0 && <div className="mp-left"><dt>Days left</dt><dd>{daysLeft}</dd></div>}
        </dl>
        <button className="btn soft" onClick={edit}><Icon name="edit" size={16} /> Change the plan</button>
      </aside>
    </div>
  );
}

/** Overview card: plan this month (from the 4th) or see how it's going */
export function MonthPlanCard() {
  const { months, me } = useData();
  const t = today(), ym = t.slice(0, 7), day = Number(t.slice(8));
  const plan = months.find((m) => m.id === ym);
  const next = addMonths(ym, 1);
  if (!plan) {
    return (
      <section className={`card mp-card prompt ${day >= 4 ? "due" : ""}`}>
        <span className="mp-card-ico">🗓️</span>
        <div>
          <h2>{day >= 4 ? `Time to plan ${monthName(ym)}` : `Plan ${monthName(ym)}`}</h2>
          <p>{day === 4 ? "It's the 4th, your monthly planning day." : day > 4 ? "You haven't planned this month yet." : "Your planning day is the 4th, but you can start now."} What's coming in, what you'll save, and the big things.</p>
        </div>
        <a className="btn primary" href={`#/month/${ym}`}>Plan {monthName(ym)}</a>
      </section>
    );
  }
  const plannedIn = plan.income.reduce((a, r) => a + r.amount, 0);
  return (
    <section className="card mp-card">
      <div className="card-head">
        <h2>🗓️ {monthName(ym)} plan</h2>
        <a href={`#/month/${ym}`} className="more">Open <Icon name="arrow" size={14} /></a>
      </div>
      <p className="muted small">{fmt(plannedIn, me.base)} coming in · {plan.saves.length} saving goal{plan.saves.length === 1 ? "" : "s"} · {plan.big.filter((b) => b.done).length}/{plan.big.length} big things done</p>
      {day >= 25 && !months.some((m) => m.id === next) && <a className="btn soft sm" href={`#/month/${next}`}>Plan {monthName(next)} early</a>}
    </section>
  );
}
