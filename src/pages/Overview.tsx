import { useData } from "../store";
import { ekubOwed, ekubState } from "../lib/ekub";
import { useEdit } from "../forms";
import { go } from "../router";
import { Bar, Empty, Icon, Ring, Scale } from "../ui";
import { AREAS, EXPENSE_CATS, today, type Area } from "../types";
import { isDoneOn, plansOn, toggleOn } from "../lib/plans";
import { balances, dayTotals, debtTotals, fmt, goalSaved, heldInAccounts, monthTotals, toBase, upcomingBills } from "../lib/money";
import { IncomeCard } from "./Income";
import { MonthPlanCard } from "./MonthPlan";
import { dayName, daysInMonth, fmtDay, fmtTime, relDay, weekDays } from "../lib/dates";

export default function Overview() {
  const { me, plans, put, txns, accounts, goals, budgets, bills, wishes, debts } = useData();
  const edit = useEdit();
  const t = today(), ym = t.slice(0, 7);
  const m = monthTotals(txns, ym, accounts, goals, me);
  const out = m.expense;
  const tilt = m.income + out > 0 ? (out - m.income) / Math.max(m.income, out) : 0; // + leans to "spent"
  const mood = m.income === 0 && out === 0 ? "Start by adding what came in this month."
    : m.income < m.expense ? "Out of balance: you've spent more than came in this month."
    : m.income >= m.expense + m.saved ? (m.saved > 0 ? "In balance: you're living within your means and saving." : "In balance: more came in than you spent.")
    : "In balance on spending. You also saved from money you already had.";
  const bal = balances(accounts, txns, goals);
  const held = heldInAccounts(goals, txns, accounts, me);
  const cash = accounts.filter((a) => !a.archived).reduce((s, a) => s + toBase((bal[a.id] ?? 0) - (held[a.id] ?? 0), a.currency, me), 0);
  const inGoals = goals.filter((g) => g.status !== "spent").reduce((s, g) => s + toBase(Math.max(0, goalSaved(g, txns, accounts, me)), g.currency, me), 0);
  const { owed } = debtTotals(debts, txns, me);
  const owe = debtTotals(debts, txns, me).owe + ekubOwed(goals, txns, accounts, me); // rounds still to pay after your ekub turn count too
  const todays = plansOn(plans, t);
  const doneToday = todays.filter((p) => isDoneOn(p, t)).length;
  const week = weekDays(t, me.weekStart);
  const bills14 = upcomingBills(bills, t, 14).filter((b) => !b.paid).slice(0, 4);
  const budgetRows = budgets.map((b) => ({ b, s: m.byCat[b.category] ?? 0 })).sort((a, b) => b.s / b.b.amount - a.s / a.b.amount).slice(0, 4);
  const share = new Date().getDate() / daysInMonth(ym);
  const topGoals = goals.filter((g) => g.status === "active").slice(0, 3);
  const nextWish = wishes.filter((w) => w.status === "want" && !w.goalId).sort((a, b) => ({ high: 0, medium: 1, low: 2 })[a.priority] - ({ high: 0, medium: 1, low: 2 })[b.priority])[0];
  const savedRate = m.income > 0 ? Math.round((Math.max(0, m.saved) / m.income) * 100) : 0;

  // life balance: plans in each area this month (so far) and how many got done
  const lb: Record<string, { n: number; d: number }> = {};
  for (let i = 1; i <= Number(t.slice(8)); i++) {
    const d = `${ym}-${String(i).padStart(2, "0")}`;
    for (const p of plansOn(plans, d)) { const r = (lb[p.area] ??= { n: 0, d: 0 }); r.n++; if (isDoneOn(p, d)) r.d++; }
  }
  const lbRows = (Object.entries(lb) as [Area, { n: number; d: number }][]).sort((a, b) => b[1].n - a[1].n);
  const lbMax = Math.max(1, ...lbRows.map(([, r]) => r.n));
  const hour = new Date().getHours();

  return (
    <div className="overview">
      <header className="ov-hello">
        <div>
          <p className="ov-date">{fmtDay(t)}</p>
          <h1>{hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening"}{me.name ? `, ${me.name}` : ""}</h1>
        </div>
      </header>

      <section className="card balance">
        <div className="bal-scale" style={{ ["--pan" as string]: "var(--sand)" }}>
          <Scale tilt={tilt} size={150} />
          <span className="pan-l">In<br /><b>{fmt(m.income, me.base, { short: true })}</b></span>
          <span className="pan-r">Spent<br /><b>{fmt(out, me.base, { short: true })}</b></span>
        </div>
        <div className="bal-text">
          <p className="eyebrow">This month</p>
          <h2>{mood}</h2>
          <dl>
            <div><dt>Spent</dt><dd>{fmt(m.expense, me.base)}</dd></div>
            <div><dt>Saved</dt><dd>{fmt(m.saved, me.base)}{savedRate ? <small> · {savedRate}%</small> : null}</dd></div>
            <div><dt>Left</dt><dd className={m.net < 0 ? "neg" : ""}>{fmt(m.net, me.base)}</dd></div>
          </dl>
          <div className="bal-worth">
            <span><small>Free to use</small><b>{fmt(cash, me.base)}</b></span>
            <span><small>In goals</small><b>{fmt(inGoals, me.base)}</b></span>
            {owe > 0 && <a href="#/money/debts"><small>You owe</small><b>{fmt(owe, me.base)}</b></a>}
            {owed > 0 && <a href="#/money/debts"><small>Owed to you</small><b>{fmt(owed, me.base)}</b></a>}
          </div>
        </div>
      </section>

      <MonthPlanCard />

      <div className="ov-grid">
        <section className="card ov-today">
          <div className="card-head">
            <h2><Icon name="sun" /> Today</h2>
            <a href={`#/plan/day/${t}`} className="more">Open day <Icon name="arrow" size={14} /></a>
          </div>
          {todays.length > 0 && <p className="muted">{doneToday} of {todays.length} done{doneToday === todays.length ? " ✦ well done" : ""}</p>}
          <ul className="plans mini">
            {todays.map((p) => {
              const on = isDoneOn(p, t);
              return (
                <li key={p.id} className={on ? "done" : ""} style={{ ["--c" as string]: AREAS[p.area].color }}>
                  <button type="button" className={`tick ${on ? "on" : ""}`} aria-pressed={on} aria-label={`${on ? "Not done" : "Done"}: ${p.title}`} onClick={() => put("plans", toggleOn(p, t))}>{on && <Icon name="check" size={14} />}</button>
                  <button type="button" className="plan" onClick={() => edit({ kind: "plan", plan: p, occurrence: t })}>
                    <span className="plan-time">{p.start ? fmtTime(p.start) : "Any time"}</span>
                    <span className="plan-main"><b>{p.title}</b><small>{AREAS[p.area].emoji} {AREAS[p.area].label}</small></span>
                  </button>
                </li>
              );
            })}
          </ul>
          {!todays.length && <Empty>A free day. <button className="link" onClick={() => edit({ kind: "plan", date: t })}>Plan something</button></Empty>}
        </section>

        <section className="card ov-week">
          <div className="card-head">
            <h2><Icon name="calendar" /> This week</h2>
            <a href={`#/plan/week/${t}`} className="more">Week <Icon name="arrow" size={14} /></a>
          </div>
          <ol className="wk-strip">
            {week.map((d) => {
              const ps = plansOn(plans, d), dn = ps.filter((p) => isDoneOn(p, d)).length;
              const sp = dayTotals(txns, d, accounts, goals, me).expense;
              return (
                <li key={d} className={`${d === t ? "today" : ""} ${d > t ? "future" : ""}`}>
                  <a href={`#/plan/day/${d}`} aria-label={`${fmtDay(d)}: ${dn} of ${ps.length} done`}>
                    <small>{dayName(d, "narrow")}</small>
                    <Ring value={ps.length ? (dn / ps.length) * 100 : 0} size={38} stroke={4}><b>{Number(d.slice(8))}</b></Ring>
                    <em>{sp ? fmt(sp, me.base, { short: true }).replace(" ETB", "") : "·"}</em>
                  </a>
                </li>
              );
            })}
          </ol>
          <p className="muted small">Rings fill as you tick off plans. Below: what you spent each day.</p>
        </section>

        <IncomeCard ym={ym} compact />

        <section className="card ov-bills">
          <div className="card-head">
            <h2><Icon name="bill" /> Coming up</h2>
            <a href="#/money/bills" className="more">Bills <Icon name="arrow" size={14} /></a>
          </div>
          {bills14.length ? (
            <ul className="bill-list compact">
              {bills14.map(({ bill, due, late }) => (
                <li key={bill.id + due} className={late ? "late" : ""}>
                  <span className="bill-main"><span className="bill-date"><b>{Number(due.slice(8))}</b><small>{new Date(due + "T12:00").toLocaleDateString(undefined, { month: "short" })}</small></span>
                    <span><b>{bill.name}</b><small>{fmt(bill.amount, bill.currency)} · {late ? "late" : relDay(due, t)}</small></span></span>
                  <button className="btn primary sm" onClick={() => edit({ kind: "txn", type: "expense", billId: bill.id, date: t, due })}>Pay</button>
                </li>
              ))}
            </ul>
          ) : <Empty icon="check">No bills due in the next two weeks.</Empty>}
        </section>

        <section className="card ov-budgets">
          <div className="card-head">
            <h2><Icon name="target" /> Budgets</h2>
            <a href={`#/money/budgets/${ym}`} className="more">All <Icon name="arrow" size={14} /></a>
          </div>
          {budgetRows.length ? (
            <ul className="budgets compact">
              {budgetRows.map(({ b, s }) => {
                const pct = (s / b.amount) * 100;
                return (
                  <li key={b.id}>
                    <span className="b-head"><b>{EXPENSE_CATS[b.category]} {b.category}</b><small>{fmt(s, me.base, { short: true })} / {fmt(b.amount, me.base, { short: true })}</small></span>
                    <Bar value={pct} tone={pct > 100 ? "over" : pct > share * 110 ? "warn" : "good"} />
                  </li>
                );
              })}
            </ul>
          ) : <Empty icon="target"><button className="link" onClick={() => edit({ kind: "budget" })}>Set a monthly budget</button></Empty>}
        </section>

        <section className="card ov-goals">
          <div className="card-head">
            <h2><Icon name="savings" /> Goals</h2>
            <a href="#/savings" className="more">Savings <Icon name="arrow" size={14} /></a>
          </div>
          {topGoals.map((g) => {
            const s = g.ekub ? ekubState(g, txns, accounts, me).paid : goalSaved(g, txns, accounts, me);
            return (
              <button key={g.id} className="ov-goal" onClick={() => go("savings")}>
                <span className="g-emoji">{g.emoji}</span>
                <span className="ov-goal-main"><b>{g.name}</b><Bar value={(s / g.target) * 100} /><small>{g.ekub ? "Paid in " : ""}{fmt(s, g.currency)} of {fmt(g.target, g.currency)}</small></span>
              </button>
            );
          })}
          {!topGoals.length && <Empty icon="savings"><button className="link" onClick={() => edit({ kind: "goal" })}>Start a savings goal</button></Empty>}
          {nextWish && <p className="ov-wish">💭 Next on your wishlist: <b>{nextWish.name}</b>. <button className="link" onClick={() => edit({ kind: "goal", wish: nextWish })}>Save for it</button></p>}
        </section>

        <section className="card ov-life">
          <div className="card-head">
            <h2><Icon name="overview" /> Life balance</h2>
            <a href={`#/plan/month/${t}`} className="more">Month <Icon name="arrow" size={14} /></a>
          </div>
          <p className="muted small">Where your plans went this month, and how many you kept.</p>
          {lbRows.length ? (
            <ul className="life">
              {lbRows.map(([a, r]) => (
                <li key={a} style={{ ["--c" as string]: AREAS[a].color }}>
                  <span>{AREAS[a].emoji} {AREAS[a].label}</span>
                  <span className="life-bar"><i style={{ width: `${(r.n / lbMax) * 100}%` }}><i style={{ width: `${r.n ? (r.d / r.n) * 100 : 0}%` }} /></i></span>
                  <small>{r.d}/{r.n}</small>
                </li>
              ))}
            </ul>
          ) : <Empty>Plans you add will show here by area of life.</Empty>}
        </section>
      </div>
    </div>
  );
}
