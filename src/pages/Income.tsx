import { useData } from "../store";
import { useEdit } from "../forms";
import { Bar, Empty, Icon } from "../ui";
import { today } from "../types";
import { fmt, toBase } from "../lib/money";
import { expectedIn, paidAround, paydaysIn, planLabel, receivedIn } from "../lib/income";
import { addDays, addMonths, relDay } from "../lib/dates";

function nextPayday(s: Parameters<typeof paydaysIn>[0], from: string) {
  for (const ym of [from.slice(0, 7), addMonths(from.slice(0, 7), 1)]) { const d = paydaysIn(s, ym).find((x) => x >= from); if (d) return d; }
}

/** one card with every job or client: this month's money from each, and its saving plan */
export function IncomeCard({ ym, compact }: { ym: string; compact?: boolean }) {
  const { sources, txns, accounts, goals, me } = useData();
  const edit = useEdit();
  const t = today();
  const list = sources.filter((s) => s.active || receivedIn(s, txns, ym, accounts, me) > 0);
  const other = txns.filter((x) => x.type === "income" && !x.goalId && !x.sourceId && x.date.startsWith(ym)).reduce((a, x) => a + toBase(x.amount, accounts.find((c) => c.id === x.accountId)?.currency ?? "ETB", me), 0);
  const got = list.reduce((a, s) => a + receivedIn(s, txns, ym, accounts, me), 0) + other;
  const exp = list.reduce((a, s) => a + expectedIn(s, ym, me), 0);
  return (
    <section className="card income-card">
      <div className="card-head">
        <h2><Icon name="up" /> Income</h2>
        {compact ? <a href={`#/money/income/${ym}`} className="more">All <Icon name="arrow" size={14} /></a> : <button className="btn soft sm" onClick={() => edit({ kind: "source" })}><Icon name="plus" size={15} /> Income source</button>}
      </div>
      <div className="inc-total">
        <b>{fmt(got, me.base)}</b>
        <small>{exp > 0 ? `of about ${fmt(exp, me.base)} expected this month` : "received this month"}</small>
        {exp > 0 && <Bar value={(got / exp) * 100} tone="good" />}
      </div>
      {list.length ? (
        <ul className="inc-list">
          {list.map((s) => {
            const r = receivedIn(s, txns, ym, accounts, me), e = expectedIn(s, ym, me);
            const nxt = nextPayday(s, t);
            const late = paydaysIn(s, ym).filter((d) => d < t && d >= addDays(t, -20) && !paidAround(s, txns, d));
            const acc = accounts.find((a) => a.id === s.accountId);
            return (
              <li key={s.id} className={s.active ? "" : "ended"}>
                <button className="inc-main" onClick={() => edit({ kind: "source", source: s })} aria-label={`Edit ${s.name}`}>
                  <span className="inc-emoji">{s.emoji}</span>
                  <span className="inc-text">
                    <b>{s.name}</b>
                    <small>
                      {fmt(s.amount, s.currency)}{s.every === "month" ? " / month" : s.every === "twice" ? " twice a month" : s.every === "week" ? " / week" : " now and then"}
                      {acc && acc.currency !== s.currency ? ` → ${acc.currency}` : ""}
                      {late.length ? <em className="neg"> · not received yet</em> : nxt ? ` · next ${relDay(nxt, t).toLowerCase()}` : ""}
                    </small>
                    {e > 0 && <Bar value={(r / e) * 100} tone="good" />}
                    {!compact && s.plan.length > 0 && <small className="inc-plan">🫙 Saves {planLabel(s, goals, acc?.currency ?? me.base)}</small>}
                  </span>
                  <span className="inc-got">{fmt(r, me.base, { short: true })}</span>
                </button>
                {s.active && <button className="btn primary sm" onClick={() => edit({ kind: "txn", type: "income", preset: { sourceId: s.id } })}>Record</button>}
              </li>
            );
          })}
          {other > 0 && <li className="inc-other"><span>Other income</span><b>{fmt(other, me.base, { short: true })}</b></li>}
        </ul>
      ) : <Empty icon="up">Add each job or client you get paid from. You'll see what came in from each, get reminded on paydays, and can save part of every payment automatically.</Empty>}
      {compact && list.length === 0 && <button className="btn soft sm" onClick={() => edit({ kind: "source" })}><Icon name="plus" size={15} /> Add income source</button>}
    </section>
  );
}
