import { useData } from "../store";
import { useEdit } from "../forms";
import { Bar, Empty, Icon, Ring } from "../ui";
import { GOAL_KINDS, nowIso, today, uid, type Goal, type GoalKind, type Txn, type Wish } from "../types";
import { avgMonthlySpend, goalKind } from "../lib/goals";
import { fmt, goalSaved, perMonth, toBase } from "../lib/money";
import { diffDays, fmtDay } from "../lib/dates";
import { ekubState } from "../lib/ekub";

export default function Savings({ show = "goals" }: { show?: "goals" | "wishes" }) {
  const { goals, wishes, txns, accounts, me, user } = useData();
  const signedIn = !!user;
  const edit = useEdit();
  const active = goals.filter((g) => g.status !== "spent");
  const open = goals.filter((g) => g.status === "active");
  const finished = goals.filter((g) => g.status !== "active").sort((a, b) => doneDay(b, txns).localeCompare(doneDay(a, txns)));
  const total = active.reduce((s, g) => s + toBase(Math.max(0, goalSaved(g, txns, accounts, me)), g.currency, me), 0);
  const want = wishes.filter((w) => w.status === "want").sort((a, b) => ({ high: 0, medium: 1, low: 2 })[a.priority] - ({ high: 0, medium: 1, low: 2 })[b.priority]);
  const done = wishes.filter((w) => w.status === "bought" || w.status === "completed").sort((a, b) => (b.boughtOn ?? "").localeCompare(a.boughtOn ?? ""));
  const dropped = wishes.filter((w) => w.status === "dropped");
  const unsaved = want.filter((w) => !w.goalId || !goals.some((g) => g.id === w.goalId && g.status === "active"));
  const avg = avgMonthlySpend(txns, accounts, goals, me, today());
  return (
    <div className="savings">
      <header className="page-head">
        <div>
          <h1>{show === "goals" ? "Savings" : "Wishlist"}</h1>
          <p>{show === "goals" ? "Put money aside for what matters." : "Turn the things you want into plans you can reach."}</p>
          {show !== "goals" && signedIn && <p className="shared-note">🔗 Shared with Lifolio: add or change a wish in either app and it shows in both.</p>}
        </div>
        {show === "goals" ? <button className="btn primary" onClick={() => edit({ kind: "goal" })}><Icon name="plus" size={18} /> Goal</button>
          : <button className="btn primary" onClick={() => edit({ kind: "wish" })}><Icon name="plus" size={18} /> Wish</button>}
      </header>
      {show === "goals" ? <>

      <SavingsTop total={total} finished={finished.length} />
      {!goals.some((g) => g.ekub && g.status !== "spent") && <button className="ekub-hint" onClick={() => edit({ kind: "goal", goalKind: "ekub" })}>👥 In an ekub? <b>Add it</b> and every round you pay is counted as savings.</button>}

      {(["emergency", "ekub", "future", "travel", "hobby", "wish", "other"] as GoalKind[]).map((k) => {
        const list = open.filter((g) => goalKind(g, wishes) === k);
        const meta = GOAL_KINDS[k];
        const missing = !list.length && (k === "emergency" || k === "future");
        if (!list.length && !missing && k !== "wish") return null;
        return (
          <section key={k} className={`goal-group gk-${k}`}>
            <div className="gg-head">
              <h2>{meta.emoji} {meta.label}</h2>
              <small>{meta.hint}</small>
            </div>
            <div className="goals">
              {list.map((g) => (g.ekub ? <EkubCard key={g.id} g={g} /> : <GoalCard key={g.id} g={g} />))}
              {missing && (
                <button className="goal add suggest-goal" onClick={() => edit({ kind: "goal", goalKind: k })}>
                  <span className="sg-emoji">{meta.emoji}</span>
                  <b>{k === "emergency" ? "Start an emergency fund" : "Start saving for your future"}</b>
                  <small>{k === "emergency" ? (avg > 0 ? `Aim for 3–6 months of spending: about ${fmt(avg * 3, me.base, { short: true })}–${fmt(avg * 6, me.base, { short: true })}.` : "Aim for 3–6 months of your spending.") : "Even a small amount every payday adds up over the years."}</small>
                </button>
              )}
              {k === "wish" && unsaved.map((w) => (
                <article key={w.id} className="goal wish-pending">
                  <div className="wp-img">{w.image ? <img src={w.image} alt="" /> : <span>🎁</span>}</div>
                  <div className="wp-body">
                    <small>On your wishlist</small>
                    <b>{w.name}</b>
                    <span>{w.price ? fmt(w.price, w.currency) : "No price yet"}</span>
                    <button className="btn soft sm" onClick={() => edit({ kind: "goal", wish: w })}><Icon name="savings" size={15} /> Save for this</button>
                  </div>
                </article>
              ))}
              {k === "wish" && !list.length && !unsaved.length && <p className="muted small">Add things to your <a className="link" href="#/wishlist">wishlist</a>, then save for them here.</p>}
            </div>
          </section>
        );
      })}
      <button className="btn soft new-goal-btn" onClick={() => edit({ kind: "goal" })}><Icon name="plus" size={16} /> New goal</button>
      <Wins list={finished} />
      </> : <>
      <div className="wishes">
        {want.map((w) => <WishCard key={w.id} w={w} />)}
      </div>
      {!want.length && <Empty icon="heart">Add things you'd love to have. “Save for this” turns a wish into a goal with its own progress.</Empty>}
      {done.length > 0 && (
        <details className="bought" open>
          <summary>Done ({done.length})</summary>
          <ul>{done.map((w) => <li key={w.id}><button onClick={() => edit({ kind: "wish", wish: w })}><span className={`done-tag ${w.status}`}>{w.status === "bought" ? "Bought" : "Completed"}</span> {w.name} <small>{w.price ? fmt(w.price, w.currency) : ""}{w.boughtOn ? ` · ${fmtDay(w.boughtOn, { day: "numeric", month: "short", year: "numeric" })}` : ""}</small></button></li>)}</ul>
        </details>
      )}
      {dropped.length > 0 && (
        <details className="bought">
          <summary>No longer want ({dropped.length})</summary>
          <ul>{dropped.map((w) => <li key={w.id}><button onClick={() => edit({ kind: "wish", wish: w })}>{w.name} <small>{w.price ? fmt(w.price, w.currency) : ""}</small></button></li>)}</ul>
        </details>
      )}
      </>}
    </div>
  );
}

function GoalCard({ g }: { g: Goal }) {
  const { txns, accounts, me, wishes, put, putMany } = useData();
  const edit = useEdit();
  const saved = goalSaved(g, txns, accounts, me);
  const pct = (saved / g.target) * 100;
  const left = Math.max(0, g.target - saved);
  const pm = perMonth(left, g.targetDate, today());
  const linked = wishes.filter((w) => w.goalId === g.id && w.status === "want");
  const ready = saved >= g.target;
  const buy = async (w: Wish) => {
    const price = w.currency === g.currency ? w.price : toBase(w.price, w.currency, me) / (me.rates[g.currency] ?? 1);
    const fromGoal = Math.min(price, saved);
    const rest = Math.round((price - fromGoal) * 100) / 100;
    const msg = rest > 0
      ? `${w.name} costs ${fmt(price, g.currency)}. Use the ${fmt(fromGoal, g.currency)} in this goal, and record the other ${fmt(rest, g.currency)} from one of your accounts?`
      : `Record buying ${w.name} for ${fmt(price, g.currency)} with the money in this goal?`;
    if (!confirm(msg)) return;
    await putMany([
      { col: "txns", d: { id: uid("t_"), type: "expense", amount: Math.round(fromGoal * 100) / 100, category: "Shopping", date: today(), note: w.name, goalId: g.id, wishId: w.id, createdAt: nowIso() } },
      { col: "wishes", d: { ...w, status: "bought", boughtOn: today(), updatedAt: new Date().toISOString() } },
    ]);
    if (fromGoal >= saved - 0.5) await put("goals", { ...g, status: "spent", doneOn: today() });
    if (rest > 0) edit({ kind: "txn", type: "expense", date: today(), preset: { amount: rest, category: "Shopping", note: `${w.name} (rest of the price)` } });
  };
  return (
    <article className={`goal ${ready ? "ready" : ""}`}>
      <header>
        <Ring value={pct} size={70} stroke={7}>{linked[0]?.image ? <img className="g-photo" src={linked[0].image} alt="" /> : <span className="g-emoji">{g.emoji}</span>}</Ring>
        <div>
          <h3>{g.name}</h3>
          <p><b>{fmt(saved, g.currency)}</b> of {fmt(g.target, g.currency)}</p>
        </div>
        <button className="icon-btn" aria-label={`Edit ${g.name}`} onClick={() => edit({ kind: "goal", goal: g })}><Icon name="edit" size={18} /></button>
      </header>
      <Bar value={pct} tone={ready ? "good" : undefined} />
      {g.accountId && <p className="g-bank">🏦 Kept in {accounts.find((a) => a.id === g.accountId)?.name ?? "an account"}</p>}
      <p className="g-meta">
        {ready ? <b className="ready-tag">🎉 Goal reached!</b> : <>{Math.round(pct)}% · {fmt(left, g.currency)} to go</>}
        {!ready && pm && <> · <b>{fmt(Math.ceil(pm), g.currency)}/month</b> to make it by {fmtDay(g.targetDate!, { month: "short", year: "numeric" })}</>}
      </p>
      {linked.map((w) => (
        <div key={w.id} className="g-wish">
          <span>For: <b>{w.name}</b> · {fmt(w.price, w.currency)}</span>
          {ready && <button className="btn primary sm" onClick={() => buy(w)}>Buy it</button>}
        </div>
      ))}
      <div className="g-btns">
        <button className="btn soft sm" onClick={() => edit({ kind: "txn", type: "saving", goalId: g.id })}><Icon name="plus" size={15} /> Add money</button>
        {saved > 0 && <button className="btn ghost sm" onClick={() => edit({ kind: "txn", type: "income", goalId: g.id })}>Take out</button>}
        {ready && !linked.length && <button className="btn primary sm" onClick={() => put("goals", { ...g, status: "reached", doneOn: today() })}>🏆 Mark as done</button>}
      </div>
    </article>
  );
}

function WishCard({ w }: { w: Wish }) {
  const { goals, txns, accounts, me, put } = useData();
  const edit = useEdit();
  const g = goals.find((x) => x.id === w.goalId);
  const saved = g ? goalSaved(g, txns, accounts, me) : 0;
  return (
    <article className={`wish p-${w.priority}`}>
      <button className="wish-img" onClick={() => edit({ kind: "wish", wish: w })} aria-label={`Edit ${w.name}`}>
        {w.image ? <img src={w.image} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span>{w.trip ? "✈️" : "🎁"}</span>}
      </button>
      <div className="wish-body">
        <div className="wish-top">
          <span className={`prio ${w.priority}`}>{w.priority}</span>
          <button className="icon-btn sm" aria-label={`Edit ${w.name}`} onClick={() => edit({ kind: "wish", wish: w })}><Icon name="edit" size={17} /></button>
        </div>
        <h3>{w.name}</h3>
        {w.trip && <p className="wish-trip">✈️ Trip planned in Hikaya{w.trip.startDate ? ` · ${fmtDay(w.trip.startDate, { day: "numeric", month: "short", year: "numeric" })}` : ""}</p>}
        <p className="wish-price">{w.price ? fmt(w.price, w.currency) : "No price yet"}</p>
        {w.note && <p className="muted small">{w.note}</p>}
        {g ? (
          <div className="wish-goal"><Bar value={(saved / g.target) * 100} /><small>{g.emoji} {fmt(saved, g.currency)} saved · {Math.round((saved / g.target) * 100)}%</small></div>
        ) : null}
        <div className="wish-btns">
          {!g && <button className="btn soft sm" onClick={() => edit({ kind: "goal", wish: w })}><Icon name="savings" size={15} /> Save for this</button>}
          {!w.trip && <button className="btn ghost sm" onClick={() => edit({ kind: "txn", type: "expense", wishId: w.id })}>Bought it</button>}
          <button className="btn ghost sm" onClick={() => put("wishes", { ...w, status: "completed", boughtOn: today() })}><Icon name="check" size={15} /> {w.trip ? "We went" : "Completed"}</button>
          {w.link && <a className="btn ghost sm" href={w.link} target="_blank" rel="noreferrer"><Icon name="link" size={15} /> {w.trip ? "Open in Hikaya" : "Link"}</a>}
        </div>
      </div>
    </article>
  );
}

function EkubCard({ g }: { g: Goal }) {
  const { txns, accounts, me, put } = useData();
  const edit = useEdit();
  const e = g.ekub!;
  const st = ekubState(g, txns, accounts, me);
  const t = today();
  const turnIn = e.turn ? diffDays(t, e.turn) : undefined;
  const pct = (st.paid / st.pot) * 100;
  const round = (n: number) => `${n} of ${e.members}`;
  return (
    <article className={`goal ekub ${st.done ? "ready" : ""}`}>
      <header>
        <Ring value={pct} size={70} stroke={7}><span className="g-emoji">{g.emoji}</span></Ring>
        <div>
          <h3>{g.name}</h3>
          <p><b>{fmt(st.paid, g.currency)}</b> paid in · pot {fmt(st.pot, g.currency)}</p>
        </div>
        <button className="icon-btn" aria-label={`Edit ${g.name}`} onClick={() => edit({ kind: "goal", goal: g })}><Icon name="edit" size={18} /></button>
      </header>
      <Bar value={pct} tone={st.done ? "good" : undefined} />
      <p className="g-meta">{fmt(e.amount, g.currency)} every {e.every} · {round(st.roundsPaid)} rounds paid</p>
      {st.received ? (
        <p className="ekub-status got">🎉 You got {fmt(st.got, g.currency)} on {fmtDay(st.gotOn!, { day: "numeric", month: "short", year: "numeric" })}.{st.toPay > 0 ? <> Still to pay the group: <b>{fmt(st.toPay, g.currency)}</b> ({e.members - st.roundsPaid} rounds).</> : " All rounds paid."}</p>
      ) : (
        <p className="ekub-status">{e.turn ? (turnIn! >= 0 ? <>Your turn: <b>{fmtDay(e.turn, { day: "numeric", month: "short", year: "numeric" })}</b>{turnIn === 0 ? " (today!)." : ` · in ${turnIn} days.`}</> : <>Your turn was <b>{fmtDay(e.turn, { day: "numeric", month: "short" })}</b>. Did you get it?</>) : "Your turn isn't drawn yet."} You'll get <b>{fmt(st.pot, g.currency)}</b>.</p>
      )}
      {st.next && <p className={`ekub-next ${st.late ? "late" : ""}`}>Next payment: round {st.roundsPaid + 1} · {fmtDay(st.next, { day: "numeric", month: "short" })}{st.late ? " · late" : ""}</p>}
      <div className="g-btns">
        {st.next && <button className="btn soft sm" onClick={() => edit({ kind: "txn", type: "saving", goalId: g.id, date: st.late ? t : st.next, preset: { amount: e.amount, ...(e.payFrom ? { accountId: e.payFrom } : {}), category: "Ekub", note: `${g.name} round ${st.roundsPaid + 1}` } })}><Icon name="plus" size={15} /> Pay round {st.roundsPaid + 1}</button>}
        {!st.received && <button className="btn primary sm" onClick={() => edit({ kind: "ekubgot", goal: g, date: e.turn })}>🎉 I got my ekub</button>}
        {st.done && <button className="btn ghost sm" onClick={() => confirm(`Mark ${g.name} as finished?`) && put("goals", { ...g, status: "spent", doneOn: today() })}>Finish</button>}
      </div>
    </article>
  );
}

/** the day a goal was finished: when you marked it, or its last entry */
function doneDay(g: Goal, txns: Txn[]) {
  return g.doneOn ?? txns.filter((t) => t.goalId === g.id).reduce((d, t) => (t.date > d ? t.date : d), g.createdAt.slice(0, 10));
}

/* ── the savings you finished ── */
function Wins({ list }: { list: Goal[] }) {
  const { txns, accounts, me, wishes, put } = useData();
  const edit = useEdit();
  const putIn = (g: Goal) => txns.filter((t) => t.goalId === g.id && t.type === "saving").reduce((s, t) => {
    const cur = accounts.find((a) => a.id === t.accountId)?.currency ?? g.currency;
    return s + (cur === g.currency ? t.amount : toBase(t.amount, cur, me) / (me.rates[g.currency] ?? 1));
  }, 0);
  const total = list.reduce((s, g) => s + toBase(putIn(g), g.currency, me), 0);
  return (
    <section id="wins" className="wins">
      <div className="gg-head">
        <h2>🏆 Savings you finished</h2>
        <small>{list.length ? <>You saved <b>{fmt(total, me.base)}</b> across {list.length} goal{list.length > 1 ? "s" : ""}. Well done.</> : "When you reach a goal, it moves here."}</small>
      </div>
      {list.length > 0 && <div className="wins-list">{list.map((g) => {
        const saved = putIn(g);
        const kept = goalSaved(g, txns, accounts, me);
        const bought = wishes.find((w) => w.goalId === g.id && (w.status === "bought" || w.status === "completed"));
        const day = doneDay(g, txns);
        const months = Math.max(1, Math.round((+new Date(day) - +new Date(g.createdAt)) / (30.4 * 864e5)));
        return (
          <article key={g.id} className="win">
            <span className="win-medal">{bought?.image ? <img src={bought.image} alt="" /> : g.emoji}</span>
            <div className="win-body">
              <b>{g.name}</b>
              <small>{fmt(saved, g.currency)} saved · finished {fmtDay(day, { day: "numeric", month: "short", year: "numeric" })} · {months} month{months > 1 ? "s" : ""}</small>
              <span className={`win-tag ${g.status}`}>{g.ekub ? "👥 Ekub done" : bought ? `🛍️ Used for ${bought.name}` : g.status === "reached" ? `💰 Kept · ${fmt(kept, g.currency)} still saved` : "✓ Used"}</span>
            </div>
            <div className="win-btns">
              {g.status === "reached" && kept > 0 && <button className="btn ghost sm" onClick={() => edit({ kind: "txn", type: "income", goalId: g.id })}>Use it</button>}
              <button className="btn ghost sm" onClick={() => put("goals", { ...g, status: "active", doneOn: undefined })}>Reopen</button>
            </div>
          </article>
        );
      })}</div>}
    </section>
  );
}

/* ── the summary at the top: how much is set aside, split by what it's for ── */
const KIND_COLOR: Record<GoalKind, string> = { emergency: "#d98a6c", ekub: "#c9945a", future: "#e3c07c", travel: "#7fb0c9", hobby: "#b59ad1", wish: "#e8a8a0", other: "#a7b5a0" };
function SavingsTop({ total, finished }: { total: number; finished: number }) {
  const { goals, wishes, txns, accounts, me } = useData();
  const edit = useEdit();
  const ym = today().slice(0, 7);
  const byKind = new Map<GoalKind, number>();
  for (const g of goals.filter((g) => g.status !== "spent")) {
    const v = toBase(Math.max(0, goalSaved(g, txns, accounts, me)), g.currency, me);
    if (v > 0) { const k = goalKind(g, wishes); byKind.set(k, (byKind.get(k) ?? 0) + v); }
  }
  const parts = [...byKind.entries()].sort((a, b) => b[1] - a[1]);
  const thisMonth = txns.filter((t) => t.type === "saving" && t.goalId && t.date.startsWith(ym)).reduce((s, t) => {
    const cur = accounts.find((a) => a.id === t.accountId)?.currency ?? me.base;
    return s + toBase(t.amount, cur, me);
  }, 0);
  const open = goals.filter((g) => g.status === "active").length;
  return (
    <section className="sv-top">
      <div className="sv-total">
        <small>Set aside in goals</small>
        <b>{fmt(total, me.base)}</b>
        <span>{open} goal{open === 1 ? "" : "s"} going{thisMonth > 0 ? <> · <em>+{fmt(thisMonth, me.base)}</em> this month</> : ""}</span>
      </div>
      <div className="sv-split">
        {parts.length ? <>
          <span className="sv-bar">{parts.map(([k, v]) => <i key={k} style={{ width: `${(v / total) * 100}%`, background: KIND_COLOR[k] }} title={GOAL_KINDS[k].label} />)}</span>
          <ul>{parts.map(([k, v]) => <li key={k}><i style={{ background: KIND_COLOR[k] }} />{GOAL_KINDS[k].emoji} {GOAL_KINDS[k].label}<b>{fmt(v, me.base, { short: true })}</b></li>)}</ul>
        </> : <p>Nothing saved yet. Add money to a goal and you'll see it here.</p>}
      </div>
      <div className="sv-actions">
        <button className="btn sv-add" onClick={() => edit({ kind: "txn", type: "saving" })}><Icon name="plus" size={16} /> Add money</button>
        {finished > 0 && <button className="btn sv-wins" onClick={() => document.getElementById("wins")?.scrollIntoView({ behavior: "smooth" })}>🏆 {finished} finished</button>}
      </div>
    </section>
  );
}
