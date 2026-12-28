import { createContext, useContext, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useData } from "./store";
import { Icon, Sheet } from "./ui";
import { AREAS, CURRENCIES, GOAL_KINDS, EXPENSE_CATS, INCOME_CATS, REPEATS, nowIso, today, uid, type Account, type AccountType, type Area, type Bill, type Budget, type Currency, type Debt, type Goal, type GoalKind, type IncomeSource, type Plan, type Repeat, type Txn, type TxnType, type Wish } from "./types";
import { balances, debtLeft, fmt, goalSaved, rate } from "./lib/money";
import { ekubState, rounds } from "./lib/ekub";
import { planSplit } from "./lib/income";
import { photoToDataUrl } from "./lib/image";
import { avgMonthlySpend } from "./lib/goals";
import { fmtDay } from "./lib/dates";

export type Edit =
  | { kind: "plan"; plan?: Plan; date?: string; occurrence?: string }
  | { kind: "txn"; type?: TxnType; txn?: Txn; date?: string; goalId?: string; billId?: string; wishId?: string; due?: string; preset?: Partial<Txn> }
  | { kind: "goal"; goal?: Goal; wish?: Wish; goalKind?: GoalKind }
  | { kind: "wish"; wish?: Wish }
  | { kind: "bill"; bill?: Bill }
  | { kind: "account"; account?: Account }
  | { kind: "budget"; budget?: Budget }
  | { kind: "source"; source?: IncomeSource }
  | { kind: "debt"; debt?: Debt; debtKind?: Debt["kind"] }
  | { kind: "debtpay"; debt: Debt }
  | { kind: "ekubgot"; goal: Goal; date?: string }
  | { kind: "quick"; date?: string };

const EditCtx = createContext<(e: Edit | null) => void>(() => {});
export const useEdit = () => useContext(EditCtx);

export function EditProvider({ children }: { children: ReactNode }) {
  const [e, setE] = useState<Edit | null>(null);
  const close = () => setE(null);
  return (
    <EditCtx.Provider value={setE}>
      {children}
      {e?.kind === "plan" && <PlanForm {...e} close={close} />}
      {e?.kind === "txn" && <TxnForm {...e} close={close} />}
      {e?.kind === "goal" && <GoalForm {...e} close={close} />}
      {e?.kind === "wish" && <WishForm {...e} close={close} />}
      {e?.kind === "bill" && <BillForm {...e} close={close} />}
      {e?.kind === "account" && <AccountForm {...e} close={close} />}
      {e?.kind === "budget" && <BudgetForm {...e} close={close} />}
      {e?.kind === "source" && <SourceForm {...e} close={close} />}
      {e?.kind === "debt" && <DebtForm {...e} close={close} open={setE} />}
      {e?.kind === "debtpay" && <DebtPay debt={e.debt} close={close} />}
      {e?.kind === "ekubgot" && <EkubGot goal={e.goal} date={e.date} close={close} />}
      {e?.kind === "quick" && <Quick date={e.date} open={setE} close={close} />}
    </EditCtx.Provider>
  );
}

const num = (s: string) => Number(String(s).replace(/[, ]/g, "")) || 0;

function Foot({ onDelete, label = "Save", busy }: { onDelete?: () => void; label?: string; busy?: boolean }) {
  return (
    <div className="sheet-foot">
      {onDelete && <button type="button" className="btn ghost danger" onClick={onDelete}><Icon name="trash" size={16} /> Delete</button>}
      <span className="grow" />
      <button className="btn primary" disabled={busy}>{label}</button>
    </div>
  );
}

/* ── quick add ── */
function Quick({ date, open, close }: { date?: string; open: (e: Edit) => void; close: () => void }) {
  const d = date ?? today();
  const items: [string, string, string, Edit][] = [
    ["calendar", "Plan something", "Work, life, health…", { kind: "plan", date: d }],
    ["down", "Expense", "Money going out", { kind: "txn", type: "expense", date: d }],
    ["up", "Income", "Money coming in", { kind: "txn", type: "income", date: d }],
    ["savings", "Save toward a goal", "Put money aside", { kind: "txn", type: "saving", date: d }],
    ["swap", "Transfer", "Between your accounts", { kind: "txn", type: "transfer", date: d }],
    ["heart", "Wish", "Something you want", { kind: "wish" }],
  ];
  return (
    <Sheet title={date && date !== today() ? `Add for ${fmtDay(d, { weekday: "short", day: "numeric", month: "short" })}` : "Add"} onClose={close}>
      <div className="quick">
        {items.map(([icon, t, s, e]) => (
          <button key={t} type="button" onClick={() => open(e)}>
            <span className={`q-ico q-${icon}`}><Icon name={icon} /></span>
            <b>{t}</b><small>{s}</small>
          </button>
        ))}
      </div>
    </Sheet>
  );
}

/* ── plan ── */
function PlanForm({ plan, date, occurrence, close }: { plan?: Plan; date?: string; occurrence?: string; close: () => void }) {
  const { put, del } = useData();
  const [f, setF] = useState<Plan>(plan ?? { id: uid("p_"), title: "", date: date ?? today(), area: "work", repeat: "none", done: false, createdAt: nowIso() });
  const set = <K extends keyof Plan>(k: K, v: Plan[K]) => setF((x) => ({ ...x, [k]: v }));
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!f.title.trim()) return;
    await put("plans", { ...f, title: f.title.trim(), start: f.start || undefined, end: f.end || undefined, notes: f.notes?.trim() || undefined });
    close();
  };
  const remove = async (which: "one" | "future" | "all") => {
    if (!plan) return;
    if (which === "all") await del("plans", plan.id);
    else if (which === "one" && occurrence) await put("plans", { ...plan, skipOn: [...(plan.skipOn ?? []), occurrence] });
    else if (which === "future" && occurrence) {
      if (occurrence <= plan.date) await del("plans", plan.id);
      else { const d = new Date(occurrence + "T12:00:00"); d.setDate(d.getDate() - 1); await put("plans", { ...plan, until: d.toISOString().slice(0, 10) }); }
    }
    close();
  };
  const [asking, setAsking] = useState(false);
  return (
    <Sheet title={plan ? "Edit plan" : "Plan something"} onClose={close}>
      <form className="form" onSubmit={submit}>
        <label className="f">What
          <input value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g. Gym, Team meeting, Call Mom" required />
        </label>
        <fieldset className="f">
          <legend>Area of life</legend>
          <span className="chips">
            {(Object.keys(AREAS) as Area[]).map((a) => (
              <button type="button" key={a} className={`chip area ${f.area === a ? "on" : ""}`} style={{ ["--c" as string]: AREAS[a].color }} aria-pressed={f.area === a} onClick={() => set("area", a)}>
                {AREAS[a].emoji} {AREAS[a].label}
              </button>
            ))}
          </span>
        </fieldset>
        <div className="row3">
          <label className="f">Day<input type="date" value={f.date} onChange={(e) => set("date", e.target.value)} required /></label>
          <label className="f">From<input type="time" value={f.start ?? ""} onChange={(e) => set("start", e.target.value)} /></label>
          <label className="f">To<input type="time" value={f.end ?? ""} onChange={(e) => set("end", e.target.value)} /></label>
        </div>
        <label className="f">Repeat
          <select value={f.repeat} onChange={(e) => set("repeat", e.target.value as Repeat)}>
            {(Object.keys(REPEATS) as Repeat[]).map((r) => <option key={r} value={r}>{REPEATS[r]}</option>)}
          </select>
        </label>
        <label className="f">Notes<textarea rows={2} value={f.notes ?? ""} onChange={(e) => set("notes", e.target.value)} placeholder="Optional" /></label>
        {asking ? (
          <div className="ask">
            <p>This plan repeats. Delete…</p>
            <div className="ask-btns">
              {occurrence && <button type="button" className="btn soft" onClick={() => remove("one")}>Only this day</button>}
              {occurrence && <button type="button" className="btn soft" onClick={() => remove("future")}>This day and after</button>}
              <button type="button" className="btn soft danger" onClick={() => remove("all")}>Every day</button>
              <button type="button" className="btn ghost" onClick={() => setAsking(false)}>Keep it</button>
            </div>
          </div>
        ) : (
          <Foot onDelete={plan ? () => (plan.repeat !== "none" ? setAsking(true) : confirm(`Delete "${plan.title}"?`) && remove("all")) : undefined} label={plan ? "Save" : "Add to calendar"} />
        )}
      </form>
    </Sheet>
  );
}

/* ── money in / out / saved / moved ── */
const TYPE_TITLE: Record<TxnType, string> = { expense: "Expense", income: "Income", saving: "Save toward a goal", transfer: "Transfer", debt: "Debt payment" };
function TxnForm({ type = "expense", txn, date, goalId, billId, wishId, due, preset, close }: { type?: TxnType; txn?: Txn; date?: string; goalId?: string; billId?: string; wishId?: string; due?: string; preset?: Partial<Txn>; close: () => void }) {
  const { accounts, goals, txns, bills, wishes, sources, put, putMany, del, me } = useData();
  const wish = wishes.find((w) => w.id === (txn?.wishId ?? wishId));
  const live = accounts.filter((a) => !a.archived);
  const bill = bills.find((b) => b.id === (txn?.billId ?? billId));
  const [f, setF] = useState<Txn>(txn ?? {
    id: uid("t_"), type, amount: bill?.amount ?? wish?.price ?? 0, wishId, date: date ?? today(), createdAt: nowIso(),
    category: type === "income" && goalId ? "From savings" : type === "income" ? "Salary" : type === "saving" ? "Savings" : type === "transfer" ? "Transfer" : bill?.category ?? "Food",
    accountId: bill?.accountId ?? live[0]?.id, toAccountId: type === "transfer" ? live[1]?.id : undefined,
    goalId: goalId ?? (type === "saving" ? goals.find((g) => g.status === "active")?.id : undefined), billId, note: bill ? bill.name : wish?.name, ...preset,
  });
  const [amt, setAmt] = useState(f.amount ? String(f.amount) : "");
  const [toAmt, setToAmt] = useState(f.toAmount ? String(f.toAmount) : "");
  // paid in another currency and converted (e.g. a USD salary into birr)
  const [conv, setConv] = useState(!!f.orig);
  const [origAmt, setOrigAmt] = useState(f.orig ? String(f.orig.amount) : "");
  const [origCur, setOrigCur] = useState<Currency>(f.orig?.currency ?? "USD");
  const [rateIn, setRateIn] = useState("");
  const [planFor, setPlanFor] = useState<Txn | null>(null); // after saving an income with a saving plan
  const [newAcc, setNewAcc] = useState<{ for: "from" | "to"; name: string; currency: Currency } | null>(null);
  const liveSources = sources.filter((x) => x.active);
  const presetSrc = useState(() => (!txn && preset?.sourceId ? preset.sourceId : undefined))[0];
  const set = <K extends keyof Txn>(k: K, v: Txn[K]) => setF((x) => ({ ...x, [k]: v }));
  const bal = balances(accounts, txns, goals);
  const from = accounts.find((a) => a.id === f.accountId), to = accounts.find((a) => a.id === f.toAccountId);
  const crossCur = f.type === "transfer" && from && to && from.currency !== to.currency;
  const cats = f.type === "income" ? INCOME_CATS : EXPENSE_CATS;
  const fromGoal = f.type === "expense" && !f.accountId && !!f.goalId;
  const takeOut = f.type === "income" && !!f.goalId;
  const goal = goals.find((g) => g.id === f.goalId);
  const accCur = (from?.currency ?? "ETB") as Currency;
  const defaultRate = Math.round((rate(origCur, me) / rate(accCur, me)) * 100) / 100;
  const effRate = num(rateIn) || defaultRate;
  const convert = (o: string, r: number) => { const v = num(o) * r; if (v) setAmt(String(Math.round(v * 100) / 100)); };
  const pickSource = (sid?: string) => {
    const src = sources.find((x) => x.id === sid);
    setF((x) => ({ ...x, sourceId: sid, accountId: src?.accountId ?? x.accountId, category: sid ? "Salary" : x.category }));
    if (!src) return;
    const acc = accounts.find((a) => a.id === (src.accountId ?? f.accountId));
    if (acc && src.currency !== acc.currency) {
      setConv(true); setOrigCur(src.currency); setOrigAmt(String(src.amount));
      const r = Math.round((rate(src.currency, me) / rate(acc.currency, me)) * 100) / 100; setRateIn(String(r));
      setAmt(String(Math.round(src.amount * r * 100) / 100));
    } else { setConv(false); setAmt(String(src.amount)); }
  };
  useEffect(() => { if (presetSrc) pickSource(presetSrc); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const amount = num(amt);
    if (!amount) return;
    if (f.type === "saving" && !f.goalId) return alert("Pick a goal to save toward.");
    if (f.type === "transfer" && (!f.accountId || !f.toAccountId || f.accountId === f.toAccountId)) return alert("Pick two different accounts.");
    const isIncome = f.type === "income" && !takeOut;
    const next: Txn = { ...f, amount, toAmount: crossCur ? num(toAmt) || undefined : undefined, note: f.note?.trim() || undefined,
      orig: isIncome && conv && num(origAmt) ? { amount: num(origAmt), currency: origCur } : undefined, sourceId: isIncome ? f.sourceId : undefined };
    await put("txns", next);
    const src = sources.find((x) => x.id === next.sourceId);
    if (!txn && src && planSplit(src, amount, goals).length) { setPlanFor(next); return; }
    if (bill && !txn) await put("bills", { ...bill, paid: { ...bill.paid, [billKeyFor(bill, due ?? next.date)]: next.id } });
    if (wish && !txn) await put("wishes", { ...wish, status: "bought", boughtOn: next.date });
    close();
  };
  if (planFor) {
    const src = sources.find((x) => x.id === planFor.sourceId)!;
    return <PlanStep txn={planFor} src={src} cur={accCur} close={close} save={(list) => putMany(list.map((d) => ({ col: "txns" as const, d })))} />;
  }
  return (
    <Sheet title={txn ? `Edit ${TYPE_TITLE[f.type].toLowerCase()}` : bill ? `Pay ${bill.name}` : wish ? `Bought: ${wish.name}` : takeOut ? "Take money out of a goal" : TYPE_TITLE[f.type]} onClose={close}>
      <form className="form" onSubmit={submit}>
        {!txn && !bill && !wish && !takeOut && (
          <span className="seg">
            {(["expense", "income", "saving", "transfer"] as TxnType[]).map((t) => (
              <button type="button" key={t} className={f.type === t ? "on" : ""} aria-pressed={f.type === t} onClick={() => setF((x) => ({ ...x, type: t, category: t === "income" ? "Salary" : t === "saving" ? "Savings" : t === "transfer" ? "Transfer" : "Food", goalId: t === "saving" ? x.goalId ?? goals.find((g) => g.status === "active")?.id : undefined, toAccountId: t === "transfer" ? live.find((a) => a.id !== x.accountId)?.id : undefined }))}>
                {t === "saving" ? "Save" : TYPE_TITLE[t]}
              </button>
            ))}
          </span>
        )}
        {f.type === "income" && !takeOut && liveSources.length > 0 && (
          <fieldset className="f">
            <legend>From</legend>
            <span className="chips">
              {liveSources.map((x) => (
                <button type="button" key={x.id} className={`chip ${f.sourceId === x.id ? "on" : ""}`} aria-pressed={f.sourceId === x.id} onClick={() => pickSource(f.sourceId === x.id ? undefined : x.id)}>{x.emoji} {x.name}</button>
              ))}
            </span>
          </fieldset>
        )}
        {f.type === "income" && !takeOut && (
          <label className="check">
            <input type="checkbox" checked={conv} onChange={(e) => { setConv(e.target.checked); if (e.target.checked && !rateIn) setRateIn(String(defaultRate)); }} />
            Paid in another currency and converted
          </label>
        )}
        {f.type === "income" && !takeOut && conv && (
          <div className="conv">
            <label className="f">They paid
              <span className="amount-in"><input inputMode="decimal" value={origAmt} onChange={(e) => { setOrigAmt(e.target.value); convert(e.target.value, effRate); }} placeholder="0" /><em>
                <select className="cur-pick" value={origCur} aria-label="Currency they paid in" onChange={(e) => { const c = e.target.value as Currency; setOrigCur(c); const r = Math.round((rate(c, me) / rate(accCur, me)) * 100) / 100; setRateIn(String(r)); convert(origAmt, r); }}>
                  {CURRENCIES.filter((c) => c !== accCur).map((c) => <option key={c}>{c}</option>)}
                </select></em></span>
            </label>
            <label className="f">Rate (1 {origCur} =)
              <span className="amount-in"><input inputMode="decimal" value={rateIn} onChange={(e) => { setRateIn(e.target.value); convert(origAmt, num(e.target.value)); }} placeholder={String(defaultRate)} /><em>{accCur}</em></span>
            </label>
          </div>
        )}
        <label className="f big-amount">{f.type === "income" && conv ? "You received" : "Amount"}
          <span className="amount-in">
            <input inputMode="decimal" value={amt} onChange={(e) => setAmt(e.target.value)} placeholder="0" required autoComplete="off" />
            <em>{fromGoal ? goals.find((g) => g.id === f.goalId)?.currency : from?.currency ?? "ETB"}</em>
          </span>
        </label>
        {takeOut && <p className="muted">Moves money out of <b>{goal?.emoji} {goal?.name}</b> back into an account. It isn't counted as income.</p>}
        {(f.type === "expense" || (f.type === "income" && !takeOut)) && (
          <fieldset className="f">
            <legend>Category</legend>
            <span className="chips">
              {Object.entries(cats).map(([c, e]) => (
                <button type="button" key={c} className={`chip ${f.category === c ? "on" : ""}`} aria-pressed={f.category === c} onClick={() => set("category", c)}>{e} {c}</button>
              ))}
            </span>
          </fieldset>
        )}
        {f.type === "saving" && goal?.accountId && (
          <p className="kept-note">🏦 {goal.name} is kept in <b>{accounts.find((a) => a.id === goal.accountId)?.name}</b>. {goal.accountId === f.accountId ? "It stays in that account, set aside for the goal." : "This moves the money there."}</p>
        )}
        {f.type === "saving" && (
          <label className="f">Goal
            <select value={f.goalId ?? ""} onChange={(e) => set("goalId", e.target.value)} required>
              <option value="" disabled>Choose a goal</option>
              {goals.filter((g) => g.status === "active" || g.id === f.goalId).map((g) => <option key={g.id} value={g.id}>{g.emoji} {g.name} · {fmt(goalSaved(g, txns, accounts, me), g.currency)} of {fmt(g.target, g.currency)}</option>)}
            </select>
          </label>
        )}
        {!fromGoal && (
          <div className={f.type === "transfer" ? "row2" : ""}>
            <label className="f">{f.type === "income" ? "Into" : "From"}
              <select value={f.accountId ?? ""} onChange={(e) => (e.target.value === "__new" ? setNewAcc({ for: "from", name: "", currency: "USD" }) : set("accountId", e.target.value))} required>
                {live.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency}) · {fmt(bal[a.id] ?? 0, a.currency)}</option>)}
                <option value="__new">＋ New account…</option>
              </select>
            </label>
            {f.type === "transfer" && (
              <label className="f">To
                <select value={f.toAccountId ?? ""} onChange={(e) => (e.target.value === "__new" ? setNewAcc({ for: "to", name: "", currency: "USD" }) : set("toAccountId", e.target.value))} required>
                  {live.filter((a) => a.id !== f.accountId).map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency}) · {fmt(bal[a.id] ?? 0, a.currency)}</option>)}
                  <option value="__new">＋ New account (e.g. USD)…</option>
                </select>
              </label>
            )}
          </div>
        )}
        {newAcc && (
          <div className="new-acc">
            <b>New account</b>
            <div className="row2">
              <label className="f">Name<input value={newAcc.name} onChange={(e) => setNewAcc({ ...newAcc, name: e.target.value })} placeholder="e.g. Payoneer, Dollar cash" autoFocus /></label>
              <label className="f">Currency<select value={newAcc.currency} onChange={(e) => setNewAcc({ ...newAcc, currency: e.target.value as Currency })}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></label>
            </div>
            <div className="new-acc-btns">
              <button type="button" className="btn ghost sm" onClick={() => setNewAcc(null)}>Cancel</button>
              <button type="button" className="btn primary sm" onClick={async () => {
                const name = newAcc.name.trim() || `${newAcc.currency} account`;
                const a: Account = { id: uid("a_"), name, type: "bank", currency: newAcc.currency, opening: 0, color: "#c18b62", createdAt: nowIso() };
                await put("accounts", a);
                set(newAcc.for === "to" ? "toAccountId" : "accountId", a.id);
                setNewAcc(null);
              }}>Add account</button>
            </div>
            <small className="muted">Starts at 0. You can set its starting balance later under Money → Accounts.</small>
          </div>
        )}
        {crossCur && (
          <label className="f">Arrives as ({to!.currency})
            <input inputMode="decimal" value={toAmt} onChange={(e) => setToAmt(e.target.value)} placeholder={String(Math.round(num(amt) * ((me.rates[from!.currency] ?? 1) / (me.rates[to!.currency] ?? 1)) * 100) / 100)} />
          </label>
        )}
        <div className="row2">
          <label className="f">Day<input type="date" value={f.date} onChange={(e) => set("date", e.target.value)} required /></label>
          <label className="f">Note<input value={f.note ?? ""} onChange={(e) => set("note", e.target.value)} placeholder="Optional" /></label>
        </div>
        <Foot onDelete={txn ? async () => { if (confirm("Delete this entry?")) { await del("txns", txn.id); if (bill) { const p = { ...bill.paid }; for (const k in p) if (p[k] === txn.id) delete p[k]; await put("bills", { ...bill, paid: p }); } close(); } } : undefined} label={txn ? "Save" : takeOut ? "Take out" : f.type === "saving" ? "Save it" : bill ? "Mark as paid" : wish ? "Record purchase" : "Add"} />
      </form>
    </Sheet>
  );
}
const billKeyFor = (b: Bill, day: string) => (b.every === "month" ? day.slice(0, 7) : b.every === "year" ? day.slice(0, 4) : "once");

/* ── goal ── */
const GOAL_EMOJI = ["🎯", "💻", "📷", "🛟", "✈️", "🗾", "🏝️", "⛰️", "🎨", "🎸", "🐎", "🏊", "🧶", "🏡", "🚗", "🎓", "💍", "🕋", "📱", "🛋️", "🌍"];
function GoalForm({ goal, wish, goalKind: startKind, close }: { goal?: Goal; wish?: Wish; goalKind?: GoalKind; close: () => void }) {
  const { put, del, txns, wishes, accounts, goals, me } = useData();
  const startK: GoalKind = goal?.kind ?? (wish?.trip ? "travel" : wish ? "wish" : startKind ?? "other");
  const [f, setF] = useState<Goal>(goal ?? { id: uid("g_"), kind: startK, name: wish?.name ?? (startK === "emergency" ? "Emergency fund" : startK === "future" ? "Future & retirement" : ""), emoji: GOAL_KINDS[startK].emoji, target: wish?.price ?? 0, currency: wish?.currency ?? me.base, targetDate: wish?.trip?.startDate, status: "active", createdAt: nowIso() });
  const [target, setTarget] = useState(f.target ? String(f.target) : "");
  const linked = wishes.find((w) => w.goalId === f.id);
  const [wishId, setWishId] = useState<string>(wish?.id ?? linked?.id ?? "");
  const set = <K extends keyof Goal>(k: K, v: Goal[K]) => setF((x) => ({ ...x, [k]: v }));
  const used = !!goal && txns.some((t) => t.goalId === goal.id);
  const avg = avgMonthlySpend(txns, accounts, goals, me, today());
  const inCur = (v: number) => Math.round(v / rate(f.currency, me));
  const freeWishes = wishes.filter((w) => w.status === "want" && (!w.goalId || w.goalId === f.id));
  const pickKind = (k: GoalKind) => setF((x) => ({ ...x, kind: k, emoji: GOAL_KINDS[k].emoji, name: x.name || (k === "emergency" ? "Emergency fund" : k === "future" ? "Future & retirement" : k === "ekub" ? "Ekub" : x.name) }));
  const isEkub = f.kind === "ekub";
  const [ek, setEk] = useState({ amount: f.ekub?.amount ? String(f.ekub.amount) : "", every: f.ekub?.every ?? "month", start: f.ekub?.start ?? today(), members: f.ekub?.members ? String(f.ekub.members) : "", turn: f.ekub?.turn ?? "", payFrom: f.ekub?.payFrom ?? "" });
  const ekPot = num(ek.amount) * num(ek.members);
  return (
    <Sheet title={goal ? (isEkub ? "Edit ekub" : "Edit goal") : wish ? `Save for ${wish.name}` : isEkub ? "New ekub" : "New savings goal"} onClose={close}>
      <form className="form" onSubmit={async (e) => {
        e.preventDefault();
        if (isEkub) {
          const amount = num(ek.amount), members = Math.round(num(ek.members));
          if (!f.name.trim() || !amount || members < 2) return;
          const ekub = { amount, every: ek.every as "week" | "month", start: ek.start, members, turn: ek.turn || undefined, payFrom: ek.payFrom || undefined };
          const g = { ...f, name: f.name.trim(), target: amount * members, ekub };
          await put("goals", { ...g, targetDate: rounds(g).at(-1) });
          close(); return;
        }
        const t = num(target); if (!f.name.trim() || !t) return;
        await put("goals", { ...f, name: f.name.trim(), target: t, targetDate: f.targetDate || undefined, ekub: undefined });
        // link (or unlink) a wish
        for (const w of wishes.filter((w) => w.goalId === f.id && w.id !== wishId)) await put("wishes", { ...w, goalId: undefined });
        const w = wishes.find((x) => x.id === wishId);
        if (w && w.goalId !== f.id) await put("wishes", { ...w, goalId: f.id });
        close();
      }}>
        <fieldset className="f"><legend>What is it for?</legend>
          <span className="chips">{(Object.keys(GOAL_KINDS) as GoalKind[]).map((k) => (
            <button type="button" key={k} className={`chip ${f.kind === k ? "on" : ""}`} aria-pressed={f.kind === k} onClick={() => pickKind(k)}>{GOAL_KINDS[k].emoji} {GOAL_KINDS[k].label}</button>
          ))}</span>
          <small className="muted">{GOAL_KINDS[f.kind ?? "other"].hint}</small>
        </fieldset>
        {(f.kind === "wish" || (f.kind === "travel" && wishes.some((w) => w.trip))) && (
          <label className="f">From your wishlist
            <select value={wishId} onChange={(e) => {
              const w = wishes.find((x) => x.id === e.target.value); setWishId(e.target.value);
              if (w) { setF((x) => ({ ...x, name: x.name || w.name, currency: used ? x.currency : w.currency })); if (!num(target) && w.price) setTarget(String(w.price)); }
            }}>
              <option value="">Not linked to a wish</option>
              {freeWishes.map((w) => <option key={w.id} value={w.id}>{w.name}{w.price ? ` · ${fmt(w.price, w.currency)}` : ""}</option>)}
            </select>
          </label>
        )}
        <fieldset className="f"><legend>Icon</legend>
          <span className="chips emoji">{GOAL_EMOJI.map((em) => <button type="button" key={em} className={`chip ${f.emoji === em ? "on" : ""}`} aria-pressed={f.emoji === em} onClick={() => set("emoji", em)}>{em}</button>)}</span>
        </fieldset>
        <label className="f">Name<input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Emergency fund" required /></label>
        {isEkub && (
          <div className="ekub-fields">
            <div className="row2">
              <label className="f">You pay each round<input inputMode="decimal" value={ek.amount} onChange={(e) => setEk({ ...ek, amount: e.target.value })} placeholder="e.g. 5000" required /></label>
              <label className="f">Currency
                <select value={f.currency} onChange={(e) => setF((x) => ({ ...x, currency: e.target.value as Currency, accountId: undefined }))} disabled={used}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select>
              </label>
            </div>
            <div className="row2">
              <label className="f">Every
                <select value={ek.every} onChange={(e) => setEk({ ...ek, every: e.target.value as "week" | "month" })}><option value="month">Month</option><option value="week">Week</option></select>
              </label>
              <label className="f">Members (rounds)<input inputMode="numeric" value={ek.members} onChange={(e) => setEk({ ...ek, members: e.target.value })} placeholder="e.g. 12" required /></label>
            </div>
            <div className="row2">
              <label className="f">First round<input type="date" value={ek.start} onChange={(e) => setEk({ ...ek, start: e.target.value })} required /></label>
              <label className="f">My turn<input type="date" value={ek.turn} onChange={(e) => setEk({ ...ek, turn: e.target.value })} /><small className="muted">Leave empty if it's drawn by lottery.</small></label>
            </div>
            <label className="f">I pay from
              <select value={ek.payFrom} onChange={(e) => setEk({ ...ek, payFrom: e.target.value })}>
                <option value="">Choose when I pay</option>
                {accounts.filter((a) => !a.archived && a.currency === f.currency).map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}
              </select>
            </label>
            {ekPot > 0 && <p className="suggest">On your turn you get <b>{fmt(ekPot, f.currency)}</b> ({fmt(num(ek.amount), f.currency)} × {num(ek.members)}). Every round you pay is saved here until then.</p>}
          </div>
        )}
        {!isEkub && <>
        <div className="row2">
          <label className="f">Target<input inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} required /></label>
          <label className="f">Currency
            <select value={f.currency} onChange={(e) => set("currency", e.target.value as Currency)} disabled={used}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select>
          </label>
        </div>
        <label className="f">Kept in
          <select value={f.accountId ?? ""} onChange={(e) => set("accountId", e.target.value || undefined)}>
            <option value="">Not in a specific account</option>
            {accounts.filter((a) => !a.archived && a.currency === f.currency).map((a) => <option key={a.id} value={a.id}>🏦 {a.name} ({a.currency})</option>)}
          </select>
          <small className="muted">{f.accountId ? "Money you save here moves into this account and stays in its balance, marked as set aside for this goal." : `Pick the bank account where you really keep this money (only ${f.currency} accounts are shown).`}</small>
        </label>
        {f.kind === "emergency" && avg > 0 && (
          <div className="suggest">
            <p>You spend about <b>{fmt(avg, me.base)}</b> a month. A safe emergency fund is <b>3 to 6 months</b> of that.</p>
            <span className="chips">{[3, 6].map((n) => <button type="button" key={n} className="chip" onClick={() => setTarget(String(inCur(avg * n)))}>{n} months · {fmt(inCur(avg * n), f.currency)}</button>)}</span>
          </div>
        )}
        {f.kind === "future" && (
          <div className="suggest">
            <p>Long-term money grows best when it's regular. Many people put aside <b>10–15%</b> of every payment. Add it to your income's saving plan so it happens each payday.</p>
          </div>
        )}
        <label className="f">Reach it by<input type="date" value={f.targetDate ?? ""} onChange={(e) => set("targetDate", e.target.value)} /></label>
        </>}
        <Foot onDelete={goal ? async () => {
          if (used && !confirm(`"${goal.name}" has savings in it. Deleting the goal also deletes those saving entries, and the money goes back to your accounts. Continue?`)) return;
          if (!used && !confirm(`Delete "${goal.name}"?`)) return;
          for (const t of txns.filter((t) => t.goalId === goal.id)) await del("txns", t.id);
          for (const w of wishes.filter((w) => w.goalId === goal.id)) await put("wishes", { ...w, goalId: undefined });
          await del("goals", goal.id); close();
        } : undefined} label={goal ? "Save" : "Create goal"} />
      </form>
    </Sheet>
  );
}

/* ── wish ── */
function WishForm({ wish, close }: { wish?: Wish; close: () => void }) {
  const { put, del } = useData();
  const [f, setF] = useState<Wish>(wish ?? { id: uid("w_"), name: "", price: 0, currency: "ETB", priority: "medium", status: "want", createdAt: nowIso() });
  const [price, setPrice] = useState(f.price ? String(f.price) : "");
  const [photoBusy, setPhotoBusy] = useState(false);
  const set = <K extends keyof Wish>(k: K, v: Wish[K]) => setF((x) => ({ ...x, [k]: v }));
  return (
    <Sheet title={wish ? "Edit wish" : "Something you want"} onClose={close}>
      <form className="form" onSubmit={async (e) => { e.preventDefault(); if (!f.name.trim()) return; await put("wishes", { ...f, name: f.name.trim(), price: num(price), link: f.link?.trim() || undefined, image: f.image || undefined, note: f.note?.trim() || undefined }); close(); }}>
        <label className="f">What<input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. New phone" required /></label>
        <div className="row2">
          <label className="f">Price<input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0" /></label>
          <label className="f">Currency<select value={f.currency} onChange={(e) => set("currency", e.target.value as Currency)}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></label>
        </div>
        {wish && (
          <fieldset className="f"><legend>Status</legend>
            <span className="seg seg-4">{([["want", "Want it"], ["bought", "Bought"], ["completed", "Completed"], ["dropped", "No longer want"]] as const).map(([v, l]) => (
              <button type="button" key={v} className={f.status === v ? "on" : ""} aria-pressed={f.status === v} onClick={() => setF((x) => ({ ...x, status: v, boughtOn: v === "bought" || v === "completed" ? x.boughtOn ?? today() : undefined }))}>{l}</button>
            ))}</span>
          </fieldset>
        )}
        {wish && (f.status === "bought" || f.status === "completed") && (
          <label className="f">{f.status === "bought" ? "Bought on" : "Completed on"}<input type="date" value={f.boughtOn ?? today()} onChange={(e) => set("boughtOn", e.target.value || undefined)} /></label>
        )}
        <fieldset className="f"><legend>Priority</legend>
          <span className="seg">{(["low", "medium", "high"] as const).map((p) => <button type="button" key={p} className={f.priority === p ? "on" : ""} aria-pressed={f.priority === p} onClick={() => set("priority", p)}>{p[0].toUpperCase() + p.slice(1)}</button>)}</span>
        </fieldset>
        <label className="f">Link<input type="url" value={f.link ?? ""} onChange={(e) => set("link", e.target.value)} placeholder="https://…" /></label>
        <div className="f">
          <span className="f-label">Photo</span>
          <div className="wish-photo">
            {f.image ? <img src={f.image} alt="" referrerPolicy="no-referrer" /> : <span className="wish-photo-empty">🎁</span>}
            <div className="wish-photo-btns">
              <label className="btn soft sm">
                <Icon name="plus" size={15} /> {f.image ? "Change photo" : "Upload a photo"}
                <input type="file" accept="image/*" hidden onChange={async (e) => {
                  const file = e.target.files?.[0]; e.target.value = "";
                  if (!file) return;
                  setPhotoBusy(true);
                  try { set("image", await photoToDataUrl(file)); } catch { alert("Couldn't use that photo. Try another one."); }
                  setPhotoBusy(false);
                }} />
              </label>
              {f.image && <button type="button" className="btn ghost sm" onClick={() => set("image", undefined)}>Remove</button>}
              {photoBusy && <small className="muted">Preparing photo…</small>}
            </div>
          </div>
        </div>
        <label className="f">Why I want it<textarea rows={2} value={f.note ?? ""} onChange={(e) => set("note", e.target.value)} /></label>
        <Foot onDelete={wish ? async () => { if (confirm(`Delete "${wish.name}"?`)) { await del("wishes", wish.id); close(); } } : undefined} label={wish ? "Save" : "Add to wishlist"} />
      </form>
    </Sheet>
  );
}

/* ── bill ── */
function BillForm({ bill, close }: { bill?: Bill; close: () => void }) {
  const { put, del, accounts } = useData();
  const [f, setF] = useState<Bill>(bill ?? { id: uid("b_"), name: "", amount: 0, currency: "ETB", category: "Utilities", every: "month", day: new Date().getDate(), accountId: accounts[0]?.id, paid: {}, createdAt: nowIso() });
  const [amt, setAmt] = useState(f.amount ? String(f.amount) : "");
  const set = <K extends keyof Bill>(k: K, v: Bill[K]) => setF((x) => ({ ...x, [k]: v }));
  return (
    <Sheet title={bill ? "Edit bill" : "New bill or subscription"} onClose={close}>
      <form className="form" onSubmit={async (e) => {
        e.preventDefault(); if (!f.name.trim()) return;
        const acc = accounts.find((a) => a.id === f.accountId);
        await put("bills", { ...f, name: f.name.trim(), amount: num(amt), currency: acc?.currency ?? f.currency, date: f.every === "month" ? undefined : f.date ?? today() });
        close();
      }}>
        <label className="f">Name<input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Rent, Internet, Netflix" required /></label>
        <div className="row2">
          <label className="f">Amount<input inputMode="decimal" value={amt} onChange={(e) => setAmt(e.target.value)} required /></label>
          <label className="f">Paid from<select value={f.accountId ?? ""} onChange={(e) => set("accountId", e.target.value)}>{accounts.filter((a) => !a.archived).map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}</select></label>
        </div>
        <fieldset className="f"><legend>How often</legend>
          <span className="seg">{(["month", "year", "once"] as const).map((v) => <button type="button" key={v} className={f.every === v ? "on" : ""} aria-pressed={f.every === v} onClick={() => set("every", v)}>{v === "month" ? "Monthly" : v === "year" ? "Yearly" : "Once"}</button>)}</span>
        </fieldset>
        {f.every === "month"
          ? <label className="f">Due on day<input type="number" min={1} max={31} value={f.day} onChange={(e) => set("day", Math.max(1, Math.min(31, Number(e.target.value) || 1)))} /></label>
          : <label className="f">Due date<input type="date" value={f.date ?? today()} onChange={(e) => set("date", e.target.value)} /></label>}
        <label className="f">Category<select value={f.category} onChange={(e) => set("category", e.target.value)}>{Object.keys(EXPENSE_CATS).map((c) => <option key={c}>{c}</option>)}</select></label>
        <Foot onDelete={bill ? async () => { if (confirm(`Delete "${bill.name}"? Payments you already recorded stay.`)) { await del("bills", bill.id); close(); } } : undefined} label={bill ? "Save" : "Add bill"} />
      </form>
    </Sheet>
  );
}

/* ── account ── */
const ACC_COLORS = ["#6f8f5f", "#7a4e8a", "#2d7fc1", "#c18b62", "#263c35", "#b5523f", "#3f8a7d", "#8a7f6f"];
function AccountForm({ account, close }: { account?: Account; close: () => void }) {
  const { put, del, txns } = useData();
  const [f, setF] = useState<Account>(account ?? { id: uid("a_"), name: "", type: "bank", currency: "ETB", opening: 0, color: ACC_COLORS[0], createdAt: nowIso() });
  const [opening, setOpening] = useState(String(f.opening || ""));
  const set = <K extends keyof Account>(k: K, v: Account[K]) => setF((x) => ({ ...x, [k]: v }));
  const used = !!account && txns.some((t) => t.accountId === account.id || t.toAccountId === account.id);
  return (
    <Sheet title={account ? "Edit account" : "New account"} onClose={close}>
      <form className="form" onSubmit={async (e) => { e.preventDefault(); if (!f.name.trim()) return; await put("accounts", { ...f, name: f.name.trim(), opening: num(opening) }); close(); }}>
        <label className="f">Name<input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. CBE, Awash, telebirr, M-Pesa" required /></label>
        <fieldset className="f"><legend>Type</legend>
          <span className="seg">{(["cash", "bank", "mobile", "card"] as AccountType[]).map((t) => <button type="button" key={t} className={f.type === t ? "on" : ""} aria-pressed={f.type === t} onClick={() => set("type", t)}>{t === "mobile" ? "Mobile money" : t[0].toUpperCase() + t.slice(1)}</button>)}</span>
        </fieldset>
        <div className="row2">
          <label className="f">Balance when you start<input inputMode="decimal" value={opening} onChange={(e) => setOpening(e.target.value)} placeholder="0" /></label>
          <label className="f">Currency<select value={f.currency} disabled={used} onChange={(e) => set("currency", e.target.value as Currency)}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></label>
        </div>
        <fieldset className="f"><legend>Colour</legend>
          <span className="swatches">{ACC_COLORS.map((c) => <button type="button" key={c} aria-label={`Colour ${c}`} aria-pressed={f.color === c} className={f.color === c ? "on" : ""} style={{ background: c }} onClick={() => set("color", c)} />)}</span>
        </fieldset>
        <Foot onDelete={account ? async () => {
          if (used) { if (confirm(`"${account.name}" has entries, so it can't be deleted. Hide it instead?`)) { await put("accounts", { ...account, archived: true }); close(); } return; }
          if (confirm(`Delete "${account.name}"?`)) { await del("accounts", account.id); close(); }
        } : undefined} label={account ? "Save" : "Add account"} />
      </form>
    </Sheet>
  );
}

/* ── budget ── */
function BudgetForm({ budget, close }: { budget?: Budget; close: () => void }) {
  const { put, del, budgets, me } = useData();
  const free = Object.keys(EXPENSE_CATS).filter((c) => c === budget?.category || !budgets.some((b) => b.category === c));
  const [cat, setCat] = useState(budget?.category ?? free[0]);
  const [amt, setAmt] = useState(budget ? String(budget.amount) : "");
  return (
    <Sheet title={budget ? `${budget.category} budget` : "New monthly budget"} onClose={close}>
      <form className="form" onSubmit={async (e) => { e.preventDefault(); const a = num(amt); if (!a) return; await put("budgets", { id: budget?.id ?? uid("bu_"), category: cat, amount: a, createdAt: budget?.createdAt ?? nowIso() }); close(); }}>
        <label className="f">Category<select value={cat} onChange={(e) => setCat(e.target.value)} disabled={!!budget}>{free.map((c) => <option key={c} value={c}>{EXPENSE_CATS[c]} {c}</option>)}</select></label>
        <label className="f">Limit per month ({me.base})<input inputMode="decimal" value={amt} onChange={(e) => setAmt(e.target.value)} required /></label>
        <Foot onDelete={budget ? async () => { if (confirm(`Remove the ${budget.category} budget?`)) { await del("budgets", budget.id); close(); } } : undefined} label={budget ? "Save" : "Add budget"} />
      </form>
    </Sheet>
  );
}

/* ── after a payday: put the planned amounts into goals ── */
function PlanStep({ txn, src, cur, close, save }: { txn: Txn; src: IncomeSource; cur: Currency; close: () => void; save: (t: Txn[]) => Promise<void> }) {
  const { goals, accounts } = useData();
  const split = planSplit(src, txn.amount, goals);
  const [rows, setRows] = useState(split.map((p) => ({ goalId: p.goalId, name: `${p.goal!.emoji} ${p.goal!.name}`, amount: String(p.amount), on: true, label: p.mode === "percent" ? `${p.value}% of this payment` : "fixed amount" })));
  const total = rows.filter((r) => r.on).reduce((a, r) => a + num(r.amount), 0);
  const acc = accounts.find((a) => a.id === txn.accountId);
  return (
    <Sheet title="Your saving plan" onClose={close}>
      <form className="form" onSubmit={async (e) => {
        e.preventDefault();
        const list = rows.filter((r) => r.on && num(r.amount) > 0).map((r) => ({ id: uid("t_"), type: "saving" as const, amount: num(r.amount), category: "Savings", date: txn.date, accountId: txn.accountId, goalId: r.goalId, note: `From ${src.name}`, createdAt: nowIso() }));
        await save(list);
        close();
      }}>
        <p className="plan-lead">You received <b>{fmt(txn.amount, cur)}</b> from {src.emoji} {src.name}. Put this aside now?</p>
        <ul className="plan-rows">
          {rows.map((r, i) => (
            <li key={r.goalId} className={r.on ? "" : "off"}>
              <label className="check"><input type="checkbox" checked={r.on} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, on: e.target.checked } : x)))} /> <span><b>{r.name}</b><small>{r.label}</small></span></label>
              <span className="amount-in sm"><input inputMode="decimal" aria-label={`Amount for ${r.name}`} value={r.amount} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, amount: e.target.value } : x)))} /><em>{cur}</em></span>
            </li>
          ))}
        </ul>
        <p className="muted small">From {acc?.name}. You'll keep {fmt(txn.amount - total, cur)} to spend.</p>
        <div className="sheet-foot">
          <button type="button" className="btn ghost" onClick={close}>Not this time</button>
          <span className="grow" />
          <button className="btn primary" disabled={!total}>Save {fmt(total, cur)}</button>
        </div>
      </form>
    </Sheet>
  );
}

/* ── a job, client or other regular income ── */
const SRC_EMOJI = ["💼", "🧑‍💻", "🎓", "🏪", "🏠", "📦", "🎨", "🤝", "🌍", "💡"];
function SourceForm({ source, close }: { source?: IncomeSource; close: () => void }) {
  const { put, del, accounts, goals, txns, me } = useData();
  const [f, setF] = useState<IncomeSource>(source ?? { id: uid("s_"), name: "", emoji: "💼", amount: 0, currency: "ETB", every: "month", day: 1, day2: 15, accountId: accounts[0]?.id, plan: [], active: true, createdAt: nowIso() });
  const [amt, setAmt] = useState(f.amount ? String(f.amount) : "");
  const set = <K extends keyof IncomeSource>(k: K, v: IncomeSource[K]) => setF((x) => ({ ...x, [k]: v }));
  const active = goals.filter((g) => g.status === "active");
  const acc = accounts.find((a) => a.id === f.accountId);
  const used = !!source && txns.some((t) => t.sourceId === source.id);
  const [newGoal, setNewGoal] = useState<{ row: number; name: string; target: string } | null>(null);
  const [goalCur, setGoalCur] = useState<Currency>(acc?.currency ?? "ETB");
  const setRow = (i: number, p: Partial<IncomeSource["plan"][number]>) => set("plan", f.plan.map((r, j) => (j === i ? { ...r, ...p } : r)));
  return (
    <Sheet title={source ? "Edit income" : "New income source"} onClose={close}>
      <form className="form" onSubmit={async (e) => {
        e.preventDefault();
        if (!f.name.trim()) return;
        await put("sources", { ...f, name: f.name.trim(), amount: num(amt), plan: f.plan.filter((p) => p.goalId && p.value > 0) });
        close();
      }}>
        <fieldset className="f"><legend>Icon</legend>
          <span className="chips emoji">{SRC_EMOJI.map((em) => <button type="button" key={em} className={`chip ${f.emoji === em ? "on" : ""}`} aria-pressed={f.emoji === em} onClick={() => set("emoji", em)}>{em}</button>)}</span>
        </fieldset>
        <label className="f">Name<input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Main job, 10 Academy, Freelance" required /></label>
        <div className="row2">
          <label className="f">Usually paid<input inputMode="decimal" value={amt} onChange={(e) => setAmt(e.target.value)} placeholder="0" /></label>
          <label className="f">They pay in<select value={f.currency} onChange={(e) => set("currency", e.target.value as Currency)}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></label>
        </div>
        <fieldset className="f"><legend>How often</legend>
          <span className="seg seg-4">{([["month", "Monthly"], ["twice", "Twice a month"], ["week", "Weekly"], ["irregular", "Now and then"]] as const).map(([v, l]) => <button type="button" key={v} className={f.every === v ? "on" : ""} aria-pressed={f.every === v} onClick={() => set("every", v)}>{l}</button>)}</span>
        </fieldset>
        {(f.every === "month" || f.every === "twice") && (
          <div className="row2">
            <label className="f">Payday (day of month)<input type="number" min={1} max={31} value={f.day ?? 1} onChange={(e) => set("day", Math.max(1, Math.min(31, Number(e.target.value) || 1)))} /></label>
            {f.every === "twice" && <label className="f">Second payday<input type="number" min={1} max={31} value={f.day2 ?? 15} onChange={(e) => set("day2", Math.max(1, Math.min(31, Number(e.target.value) || 15)))} /></label>}
          </div>
        )}
        {f.every === "week" && (
          <label className="f">Payday<select value={f.day ?? 5} onChange={(e) => set("day", Number(e.target.value))}>{["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map((d, i) => <option key={d} value={i}>{d}</option>)}</select></label>
        )}
        <label className="f">Lands in<select value={f.accountId ?? ""} onChange={(e) => set("accountId", e.target.value)}>{accounts.filter((a) => !a.archived).map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}</select></label>
        {acc && acc.currency !== f.currency && <p className="muted small">Paid in {f.currency}, converted into {acc.currency}. MIZAN will fill in today's rate ({fmt(rate(f.currency, me) / rate(acc.currency, me), acc.currency)} per {f.currency}) and you can change it each time.</p>}

        <div className="f plan-edit">
          <span className="plan-edit-title">Saving plan: from each payment, put aside…</span>
          {f.plan.map((p, i) => (
            <div key={p.id} className="plan-row">
              <span className="amount-in sm"><input inputMode="decimal" aria-label="Amount" value={p.value || ""} onChange={(e) => setRow(i, { value: num(e.target.value) })} placeholder="0" /><em>
                <select className="cur-pick" aria-label="Percent or amount" value={p.mode} onChange={(e) => setRow(i, { mode: e.target.value as "percent" | "amount" })}><option value="percent">%</option><option value="amount">{acc?.currency ?? "ETB"}</option></select></em></span>
              <span className="plan-to">into</span>
              <select aria-label="Goal" value={p.goalId} onChange={(e) => (e.target.value === "__new" ? setNewGoal({ row: i, name: "", target: "" }) : setRow(i, { goalId: e.target.value }))}>
                <option value="" disabled>Choose a goal</option>
                {active.map((g) => <option key={g.id} value={g.id}>{g.emoji} {g.name}</option>)}
                <option value="__new">＋ New goal…</option>
              </select>
              <button type="button" className="icon-btn xs" aria-label="Remove" onClick={() => set("plan", f.plan.filter((_, j) => j !== i))}><Icon name="x" size={14} /></button>
            </div>
          ))}
          {newGoal ? (
            <div className="new-acc">
              <b>New savings goal</b>
              <label className="f">What are you saving for?<input value={newGoal.name} onChange={(e) => setNewGoal({ ...newGoal, name: e.target.value })} placeholder="e.g. Emergency fund, New laptop, Hajj" autoFocus /></label>
              <div className="row2">
                <label className="f">Target<input inputMode="decimal" value={newGoal.target} onChange={(e) => setNewGoal({ ...newGoal, target: e.target.value })} placeholder="0" /></label>
                <label className="f">Currency<select value={goalCur} onChange={(e) => setGoalCur(e.target.value as Currency)}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></label>
              </div>
              <div className="new-acc-btns">
                <button type="button" className="btn ghost sm" onClick={() => setNewGoal(null)}>Cancel</button>
                <button type="button" className="btn primary sm" disabled={!newGoal.name.trim() || !num(newGoal.target)} onClick={async () => {
                  const g: Goal = { id: uid("g_"), name: newGoal.name.trim(), emoji: "🎯", target: num(newGoal.target), currency: goalCur, status: "active", createdAt: nowIso() };
                  await put("goals", g);
                  if (newGoal.row >= 0) setRow(newGoal.row, { goalId: g.id });
                  else set("plan", [...f.plan, { id: uid("pl"), goalId: g.id, mode: "percent", value: 10 }]);
                  setNewGoal(null);
                }}>Create &amp; add to plan</button>
              </div>
            </div>
          ) : (
            <div className="plan-add">
              {active.length > 0 && <button type="button" className="btn soft sm" onClick={() => set("plan", [...f.plan, { id: uid("pl"), goalId: active[0].id, mode: "percent", value: 10 }])}><Icon name="plus" size={15} /> Add to plan</button>}
              <button type="button" className={`btn ${active.length ? "ghost" : "primary"} sm`} onClick={() => setNewGoal({ row: -1, name: "", target: "" })}><Icon name="target" size={15} /> {active.length ? "New goal" : "Create a savings goal"}</button>
              {!active.length && <small className="muted">For example 10% of every payment into an emergency fund.</small>}
            </div>
          )}
        </div>
        {source && <label className="check"><input type="checkbox" checked={!f.active} onChange={(e) => set("active", !e.target.checked)} /> I don't get paid from this anymore</label>}
        <Foot onDelete={source ? async () => {
          if (used) { if (confirm(`"${source.name}" has payments recorded, so it can't be deleted. Mark it as ended instead?`)) { await put("sources", { ...source, active: false }); close(); } return; }
          if (confirm(`Delete "${source.name}"?`)) { await del("sources", source.id); close(); }
        } : undefined} label={source ? "Save" : "Add income"} />
      </form>
    </Sheet>
  );
}


/* ── debts and loans ── */
function DebtForm({ debt, debtKind = "owe", close, open }: { debt?: Debt; debtKind?: Debt["kind"]; close: () => void; open: (e: Edit) => void }) {
  const { putMany, del, accounts, txns, me } = useData();
  const [f, setF] = useState<Debt>(debt ?? { id: uid("d_"), kind: debtKind, who: "", amount: 0, currency: me.base, date: today(), createdAt: nowIso() });
  const [amt, setAmt] = useState(f.amount ? String(f.amount) : "");
  const started = txns.find((t) => t.type === "debt" && t.debtId === f.id && t.category === "Started");
  const [acc, setAcc] = useState<string>(started?.accountId ?? "");
  const set = <K extends keyof Debt>(k: K, v: Debt[K]) => setF((x) => ({ ...x, [k]: v }));
  const owe = f.kind === "owe";
  const pays = txns.filter((t) => t.type === "debt" && t.debtId === f.id && t.category !== "Started").sort((a, b) => b.date.localeCompare(a.date));
  const left = debt ? debtLeft(debt, txns) : num(amt);
  const sameCur = accounts.filter((a) => !a.archived && a.currency === f.currency);
  return (
    <Sheet title={debt ? (owe ? `I owe ${debt.who}` : `${debt.who} owes me`) : owe ? "Money I owe" : "Money owed to me"} onClose={close}>
      <form className="form" onSubmit={async (e) => {
        e.preventDefault();
        const amount = num(amt); if (!f.who.trim() || !amount) return;
        const next: Debt = { ...f, who: f.who.trim(), amount, due: f.due || undefined, note: f.note?.trim() || undefined };
        const ops: { col: "debts" | "txns"; d: never }[] = [{ col: "debts", d: next as never }];
        // the money that moved when it started (borrowed into an account, or lent out of one)
        if (acc) ops.push({ col: "txns", d: { ...(started ?? { id: uid("t_"), createdAt: nowIso() }), type: "debt", debtId: next.id, flow: owe ? "in" : "out", category: "Started", amount, accountId: acc, date: next.date, note: owe ? `Borrowed from ${next.who}` : `Lent to ${next.who}` } as never });
        await putMany(ops);
        if (!acc && started) await del("txns", started.id);
        close();
      }}>
        {!debt && (
          <span className="seg">
            <button type="button" className={owe ? "on" : ""} aria-pressed={owe} onClick={() => set("kind", "owe")}>I owe</button>
            <button type="button" className={!owe ? "on" : ""} aria-pressed={!owe} onClick={() => set("kind", "owed")}>Someone owes me</button>
          </span>
        )}
        <label className="f">{owe ? "Who do you owe?" : "Who owes you?"}<input value={f.who} onChange={(e) => set("who", e.target.value)} placeholder={owe ? "e.g. CBE loan, Dawit, Mom" : "e.g. Hana, a client"} required /></label>
        <div className="row2">
          <label className="f">Amount<input inputMode="decimal" value={amt} onChange={(e) => setAmt(e.target.value)} placeholder="0" required /></label>
          <label className="f">Currency<select value={f.currency} onChange={(e) => { set("currency", e.target.value as Currency); setAcc(""); }}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></label>
        </div>
        <div className="row2">
          <label className="f">{owe ? "Borrowed on" : "Lent on"}<input type="date" value={f.date} onChange={(e) => set("date", e.target.value)} /></label>
          <label className="f">Pay back by<input type="date" value={f.due ?? ""} onChange={(e) => set("due", e.target.value)} /></label>
        </div>
        <label className="f">{owe ? "The money went into" : "The money came out of"}
          <select value={acc} onChange={(e) => setAcc(e.target.value)}>
            <option value="">Don't change my accounts (it was before I used MIZAN)</option>
            {sameCur.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}
          </select>
        </label>
        <label className="f">Note<input value={f.note ?? ""} onChange={(e) => set("note", e.target.value)} placeholder="Optional, e.g. interest, what it was for" /></label>
        {debt && (
          <div className="debt-pays">
            <div className="card-head"><b>{owe ? "Paid back" : "Received back"}</b><span>{fmt(debt.amount - left, debt.currency)} of {fmt(debt.amount, debt.currency)}</span></div>
            {pays.length ? <ul>{pays.map((t) => (
              <li key={t.id}><span>{fmtDay(t.date, { day: "numeric", month: "short", year: "numeric" })}{t.accountId ? ` · ${accounts.find((a) => a.id === t.accountId)?.name ?? ""}` : ""}</span><b>{fmt(t.amount, debt.currency)}</b>
                <button type="button" className="icon-btn xs" aria-label="Delete this payment" onClick={() => confirm("Delete this payment?") && del("txns", t.id)}><Icon name="x" size={14} /></button></li>
            ))}</ul> : <p className="muted small">Nothing yet.</p>}
            {left > 0 && <button type="button" className="btn soft sm" onClick={() => open({ kind: "debtpay", debt })}><Icon name="plus" size={15} /> {owe ? "Pay back" : "Got paid back"}</button>}
            <label className="check"><input type="checkbox" checked={!!f.closed} onChange={(e) => set("closed", e.target.checked)} /> Settled (nothing more to pay)</label>
          </div>
        )}
        <Foot onDelete={debt ? async () => {
          if (!confirm(`Delete this debt and its ${pays.length + (started ? 1 : 0)} entries? Your account balances go back to how they were.`)) return;
          for (const t of txns.filter((t) => t.debtId === debt.id)) await del("txns", t.id);
          await del("debts", debt.id); close();
        } : undefined} label={debt ? "Save" : "Add"} />
      </form>
    </Sheet>
  );
}

function DebtPay({ debt, close }: { debt: Debt; close: () => void }) {
  const { put, accounts, txns } = useData();
  const left = debtLeft(debt, txns);
  const owe = debt.kind === "owe";
  const sameCur = accounts.filter((a) => !a.archived && a.currency === debt.currency);
  const [amt, setAmt] = useState(String(left));
  const [acc, setAcc] = useState(sameCur[0]?.id ?? "");
  const [date, setDate] = useState(today());
  return (
    <Sheet title={owe ? `Pay back ${debt.who}` : `${debt.who} paid you back`} onClose={close}>
      <form className="form" onSubmit={async (e) => {
        e.preventDefault();
        const amount = Math.min(num(amt), left); if (!amount) return;
        await put("txns", { id: uid("t_"), type: "debt", debtId: debt.id, flow: owe ? "out" : "in", category: owe ? "Paid back" : "Got back", amount, accountId: acc || undefined, date, note: debt.who, createdAt: nowIso() });
        if (amount >= left) await put("debts", { ...debt, closed: true });
        close();
      }}>
        <p className="muted">{fmt(left, debt.currency)} still {owe ? "to pay" : "to get back"}.</p>
        <label className="f big-amount">Amount<span className="amount-in"><input inputMode="decimal" value={amt} onChange={(e) => setAmt(e.target.value)} required /><em>{debt.currency}</em></span></label>
        <div className="row2">
          <label className="f">{owe ? "Paid from" : "Received into"}
            <select value={acc} onChange={(e) => setAcc(e.target.value)}>
              {sameCur.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}
              <option value="">Not from my accounts</option>
            </select>
          </label>
          <label className="f">Day<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        </div>
        <Foot label={owe ? "Record payment" : "Record it"} />
      </form>
    </Sheet>
  );
}


/* ── ekub: your turn ── */
function EkubGot({ goal, date, close }: { goal: Goal; date?: string; close: () => void }) {
  const { putMany, accounts, goals, txns, me } = useData();
  const st = ekubState(goal, txns, accounts, me);
  const sameCur = accounts.filter((a) => !a.archived && a.currency === goal.currency);
  const [amt, setAmt] = useState(String(st.pot));
  const [acc, setAcc] = useState(goal.ekub?.payFrom ?? sameCur[0]?.id ?? "");
  const [day, setDay] = useState(date && date <= today() ? date : today());
  const targets = goals.filter((g) => g.status === "active" && !g.ekub && g.currency === goal.currency);
  const [to, setTo] = useState("");
  const [saveAmt, setSaveAmt] = useState(String(st.pot));
  const left = Math.max(0, st.pot - st.paid);
  return (
    <Sheet title={`🎉 Your ${goal.name} turn`} onClose={close}>
      <form className="form" onSubmit={async (e) => {
        e.preventDefault();
        const amount = num(amt); if (!amount || !acc) return;
        const ops: { col: "txns"; d: never }[] = [
          { col: "txns", d: { id: uid("t_"), type: "income", goalId: goal.id, amount, accountId: acc, category: "Ekub", date: day, note: `My ${goal.name} turn`, createdAt: nowIso() } as never },
        ];
        const keep = Math.min(num(saveAmt), amount);
        if (to && keep > 0) ops.push({ col: "txns", d: { id: uid("t_"), type: "saving", goalId: to, amount: keep, accountId: acc, category: "Savings", date: day, note: `From my ${goal.name}`, createdAt: nowIso() } as never });
        await putMany(ops);
        close();
      }}>
        <p className="muted">{left > 0 ? `You've paid ${fmt(st.paid, goal.currency)} so far. After you get the pot, the ${fmt(left, goal.currency)} still to pay shows as money you owe the group until the last round.` : `You've paid all ${goal.ekub!.members} rounds.`}</p>
        <label className="f big-amount">You got<span className="amount-in"><input inputMode="decimal" value={amt} onChange={(e) => { setAmt(e.target.value); setSaveAmt(e.target.value); }} required /><em>{goal.currency}</em></span></label>
        <div className="row2">
          <label className="f">Into
            <select value={acc} onChange={(e) => setAcc(e.target.value)} required>
              {sameCur.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}
            </select>
          </label>
          <label className="f">Day<input type="date" value={day} onChange={(e) => setDay(e.target.value)} /></label>
        </div>
        <label className="f">Keep it as savings
          <select value={to} onChange={(e) => setTo(e.target.value)}>
            <option value="">No, I'll use it</option>
            {targets.map((g) => <option key={g.id} value={g.id}>{g.emoji} Save it toward {g.name}</option>)}
          </select>
          <small className="muted">The pot is money you saved. Put it toward a goal so it doesn't get spent by accident.</small>
        </label>
        {to && <label className="f">How much to save<input inputMode="decimal" value={saveAmt} onChange={(e) => setSaveAmt(e.target.value)} /></label>}
        <Foot label="Record it" />
      </form>
    </Sheet>
  );
}
