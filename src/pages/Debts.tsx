import { useData } from "../store";
import { useEdit } from "../forms";
import { Bar, Empty, Icon } from "../ui";
import { today, type Debt } from "../types";
import { debtLeft, debtTotals, fmt } from "../lib/money";
import { diffDays, fmtDay } from "../lib/dates";

export default function Debts() {
  const { debts, txns, me } = useData();
  const edit = useEdit();
  const { owe, owed } = debtTotals(debts, txns, me);
  const open = (k: Debt["kind"]) => debts.filter((d) => d.kind === k && !d.closed).sort((a, b) => (a.due ?? "9").localeCompare(b.due ?? "9"));
  const settled = debts.filter((d) => d.closed);
  return (
    <div className="debts">
      <section className="debt-sum">
        <button className="card ds owe" onClick={() => edit({ kind: "debt", debtKind: "owe" })}>
          <small>I owe</small><b>{fmt(owe, me.base)}</b><span><Icon name="plus" size={15} /> Add money I owe</span>
        </button>
        <button className="card ds owed" onClick={() => edit({ kind: "debt", debtKind: "owed" })}>
          <small>Owed to me</small><b>{fmt(owed, me.base)}</b><span><Icon name="plus" size={15} /> Add money owed to me</span>
        </button>
      </section>
      {(["owe", "owed"] as const).map((k) => {
        const list = open(k);
        return (
          <section key={k} className="card">
            <div className="card-head"><h2>{k === "owe" ? "🔻 I owe" : "🔺 Owed to me"}</h2></div>
            {list.length ? <ul className="debt-list">{list.map((d) => <DebtRow key={d.id} d={d} />)}</ul>
              : <Empty icon="check">{k === "owe" ? "No debts. Nicely done." : "Nobody owes you money right now."}</Empty>}
          </section>
        );
      })}
      {settled.length > 0 && (
        <details className="bought">
          <summary>Settled ({settled.length})</summary>
          <ul>{settled.map((d) => <li key={d.id}><button onClick={() => edit({ kind: "debt", debt: d })}>✓ {d.kind === "owe" ? `Paid back ${d.who}` : `${d.who} paid me back`} <small>{fmt(d.amount, d.currency)}</small></button></li>)}</ul>
        </details>
      )}
    </div>
  );
}

function DebtRow({ d }: { d: Debt }) {
  const { txns } = useData();
  const edit = useEdit();
  const left = debtLeft(d, txns);
  const t = today();
  const days = d.due ? diffDays(t, d.due) : undefined;
  const late = days !== undefined && days < 0;
  return (
    <li className={`debt ${d.kind} ${late ? "late" : ""}`}>
      <button className="debt-main" onClick={() => edit({ kind: "debt", debt: d })}>
        <span className="debt-ava">{d.who.trim()[0]?.toUpperCase()}</span>
        <span className="debt-text">
          <b>{d.who}</b>
          <small>{fmt(left, d.currency)} left of {fmt(d.amount, d.currency)}{d.due ? ` · ${late ? `${-days!} days late` : days === 0 ? "due today" : `due ${fmtDay(d.due, { day: "numeric", month: "short" })}`}` : ""}{d.note ? ` · ${d.note}` : ""}</small>
          <Bar value={((d.amount - left) / d.amount) * 100} tone="good" />
        </span>
      </button>
      <button className="btn primary sm" onClick={() => edit({ kind: "debtpay", debt: d })}>{d.kind === "owe" ? "Pay" : "Got paid"}</button>
    </li>
  );
}
