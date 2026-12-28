import { useData } from "../store";
import { useEdit } from "../forms";
import { go } from "../router";
import { Icon } from "../ui";
import { AREAS, today } from "../types";
import { isDoneOn, plansOn, toggleOn } from "../lib/plans";
import { billDueOn, billPaid, dayTotals, fmt } from "../lib/money";
import { ekubDueOn } from "../lib/ekub";
import { addDays, addMonths, dayName, daysInMonth, fmtDay, fmtMonth, fmtTime, monthGrid, weekDays, weekKey } from "../lib/dates";
import { DayPanel, FocusList, MoneyOverview } from "./parts";
import { paydayOn } from "../lib/income";

type View = "month" | "week" | "day";

export default function Calendar({ view, day }: { view: View; day: string }) {
  const { me } = useData();
  const t = today();
  const to = (v: View, d: string) => go(`plan/${v}/${d}`);
  const step = (n: number) => {
    if (view !== "month") return to(view, addDays(day, view === "week" ? 7 * n : n));
    const ym = addMonths(day.slice(0, 7), n);
    to(view, `${ym}-${String(Math.min(Number(day.slice(8)), daysInMonth(ym))).padStart(2, "0")}`);
  };
  const wd = weekDays(day, me.weekStart);
  const label = view === "month" ? fmtMonth(day.slice(0, 7)) : view === "week" ? `${fmtDay(wd[0], { day: "numeric", month: "short" })} – ${fmtDay(wd[6], { day: "numeric", month: "short", year: "numeric" })}` : fmtDay(day, { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  return (
    <div className={`cal cal-${view}`}>
      <header className="cal-top">
        <div className="cal-title">
          <h1>{label}</h1>
          <span className="cal-nav">
            <button className="icon-btn" aria-label={`Previous ${view}`} onClick={() => step(-1)}><Icon name="back" /></button>
            <button className="btn ghost sm" onClick={() => to(view, t)} disabled={view === "day" ? day === t : view === "week" ? wd.includes(t) : day.slice(0, 7) === t.slice(0, 7)}>Today</button>
            <button className="icon-btn" aria-label={`Next ${view}`} onClick={() => step(1)}><Icon name="next" /></button>
          </span>
        </div>
        <span className="cal-actions">
        <a className="btn soft sm" href={`#/month/${day.slice(0, 7)}`}><Icon name="flag" size={15} /> Month plan</a>
        <span className="seg" role="tablist" aria-label="Calendar view">
          {(["month", "week", "day"] as View[]).map((v) => (
            <button key={v} role="tab" aria-selected={view === v} className={view === v ? "on" : ""} onClick={() => to(v, day)}>{v[0].toUpperCase() + v.slice(1)}</button>
          ))}
        </span>
        </span>
      </header>

      {view === "month" && <MonthView day={day} />}
      {view === "week" && <WeekView day={day} />}
      {view === "day" && <div className="day-wrap"><DayPanel day={day} /></div>}
    </div>
  );
}

function MonthView({ day }: { day: string }) {
  const { plans, txns, bills, accounts, goals, me, sources } = useData();
  const ym = day.slice(0, 7);
  const t = today();
  const grid = monthGrid(ym, me.weekStart);
  const rows = grid.slice(35).every((d) => d.slice(0, 7) !== ym) ? grid.slice(0, 35) : grid;
  return (
    <div className="month-layout">
      <div className="month-left">
        <FocusList scope="month" k={ym} title={`${fmtMonth(ym).split(" ")[0]} intentions`} placeholder="Add a goal for this month" />
        <div className="month" role="grid" aria-label={fmtMonth(ym)}>
          {rows.slice(0, 7).map((d) => <span key={"h" + d} className="mh" role="columnheader">{dayName(d, "short")}</span>)}
          {rows.map((d) => {
            const ps = plansOn(plans, d);
            const tot = dayTotals(txns, d, accounts, goals, me);
            const due = bills.filter((b) => billDueOn(b, d));
            const unpaid = due.some((b) => !billPaid(b, d));
            const payday = sources.some((s) => paydayOn(s, d));
            const ekub = goals.some((g) => ekubDueOn(g, d)), myTurn = goals.some((g) => g.ekub && g.status !== "spent" && g.ekub.turn === d);
            const areas = [...new Set(ps.map((p) => p.area))];
            const allDone = ps.length > 0 && ps.every((p) => isDoneOn(p, d)) && d <= t;
            return (
              <button
                key={d} role="gridcell" aria-selected={d === day}
                aria-label={`${fmtDay(d)}: ${ps.length} plan${ps.length === 1 ? "" : "s"}${tot.expense ? `, spent ${fmt(tot.expense, me.base)}` : ""}${due.length ? `, ${due.length} bill${due.length > 1 ? "s" : ""}` : ""}`}
                className={`md ${d.slice(0, 7) !== ym ? "out" : ""} ${d === t ? "today" : ""} ${d === day ? "sel" : ""} ${d < t ? "past" : ""}`}
                onClick={() => go(`plan/month/${d}`)}
                onDoubleClick={() => go(`plan/day/${d}`)}
              >
                <span className="md-num">{Number(d.slice(8))}{allDone && <i className="md-star" aria-hidden="true">✦</i>}</span>
                <span className="md-dots" aria-hidden="true">
                  {areas.slice(0, 4).map((a) => <i key={a} style={{ background: AREAS[a].color }} />)}
                  {ps.length > 4 && <em>+{ps.length - 4}</em>}
                </span>
                <span className="md-plans" aria-hidden="true">
                  {ps.slice(0, 3).map((p) => <span key={p.id} className={isDoneOn(p, d) ? "done" : ""} style={{ ["--c" as string]: AREAS[p.area].color }}>{p.title}</span>)}
                  {ps.length > 3 && <small>+{ps.length - 3} more</small>}
                </span>
                <span className="md-money" aria-hidden="true">
                  {payday && <i className="md-pay" title="Payday">●</i>}
                  {ekub && <i className="md-ekub" title="Ekub round">◆</i>}
                  {myTurn && <i className="md-turn" title="Your ekub turn">★</i>}
                  {due.length > 0 && <i className={`md-bill ${unpaid ? (d < t ? "late" : "due") : "paid"}`}>●</i>}
                  {tot.income > 0 && <b className="pos">+{fmt(tot.income, me.base, { short: true }).replace(" ETB", "")}</b>}
                  {tot.expense > 0 && <b className="neg">−{fmt(tot.expense, me.base, { short: true }).replace(" ETB", "")}</b>}
                </span>
              </button>
            );
          })}
        </div>
        <p className="legend" aria-hidden="true">
          {Object.values(AREAS).slice(0, 6).map((a) => <span key={a.label}><i style={{ background: a.color }} />{a.label}</span>)}
          <span><i className="md-bill due">●</i> Bill due</span>
          <span><i className="md-pay">●</i> Payday</span>
          {goals.some((g) => g.ekub) && <span><i className="md-ekub">◆</i> Ekub</span>}
        </p>
      </div>
      <div className="month-right">
        <DayPanel day={day} compact />
        <MoneyOverview ym={ym} />
      </div>
    </div>
  );
}

function WeekView({ day }: { day: string }) {
  const { plans, txns, bills, accounts, goals, me, put } = useData();
  const edit = useEdit();
  const t = today();
  const days = weekDays(day, me.weekStart);
  const spent = days.reduce((a, d) => a + dayTotals(txns, d, accounts, goals, me).expense, 0);
  const all = days.flatMap((d) => plansOn(plans, d).map((p) => ({ p, d })));
  const done = all.filter(({ p, d }) => isDoneOn(p, d)).length;
  return (
    <div className="week-layout">
      <div className="week-side">
        <FocusList scope="week" k={weekKey(day)} title="This week's focus" placeholder="What matters most this week?" />
        <div className="week-sum">
          <span><b>{done}/{all.length}</b><small>plans done</small></span>
          <span><b>{fmt(spent, me.base, { short: true })}</b><small>spent</small></span>
        </div>
      </div>
      <ol className="week">
        {days.map((d) => {
          const ps = plansOn(plans, d);
          const tot = dayTotals(txns, d, accounts, goals, me);
          const due = bills.filter((b) => billDueOn(b, d));
          return (
            <li key={d} className={`wd ${d === t ? "today" : ""} ${d < t ? "past" : ""}`}>
              <button className="wd-head" onClick={() => go(`plan/day/${d}`)} aria-label={`Open ${fmtDay(d)}`}>
                <span><b>{dayName(d, "short")}</b><em>{Number(d.slice(8))}</em></span>
                {tot.expense > 0 && <small className="neg">−{fmt(tot.expense, me.base, { short: true })}</small>}
              </button>
              <ul>
                {ps.map((p) => {
                  const on = isDoneOn(p, d);
                  return (
                    <li key={p.id} className={on ? "done" : ""} style={{ ["--c" as string]: AREAS[p.area].color }}>
                      <button type="button" className={`tick sm ${on ? "on" : ""}`} aria-pressed={on} aria-label={`${on ? "Not done" : "Done"}: ${p.title}`} onClick={() => put("plans", toggleOn(p, d))}>{on && <Icon name="check" size={12} />}</button>
                      <button type="button" className="wd-plan" onClick={() => edit({ kind: "plan", plan: p, occurrence: d })}>
                        {p.start && <small>{fmtTime(p.start)}</small>}<span>{p.title}</span>
                      </button>
                    </li>
                  );
                })}
                {due.map((b) => <li key={b.id} className={`wd-bill ${billPaid(b, d) ? "paid" : ""}`}><Icon name="bill" size={14} /> {b.name} · {fmt(b.amount, b.currency)}</li>)}
              </ul>
              <button className="wd-add" onClick={() => edit({ kind: "plan", date: d })} aria-label={`Plan something on ${fmtDay(d)}`}><Icon name="plus" size={16} /></button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
