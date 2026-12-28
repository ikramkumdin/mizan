import { useState } from "react";
import { useData } from "../store";
import { useEdit } from "../forms";
import { hasFirebase } from "../firebase";
import { Bar, Empty, Icon, Logo, Mark } from "../ui";
import { AREAS, CURRENCIES, catEmoji, nowIso, today, uid, type Area, type Currency, type ShopList } from "../types";
import { fmt, monthTotals, txnCur } from "../lib/money";
import { isDoneOn, plansOn } from "../lib/plans";
import { addMonths, daysInMonth, fmtMonth } from "../lib/dates";

export function MoreMenu() {
  const { user, me, mode } = useData();
  const items: [string, string, string, string][] = [
    ["chart", "Reports", "Trends, categories, savings rate", "#/reports"],
    ["list", "Shopping lists", "Things you need, with prices", "#/lists"],
    ["heart", "Wishlist", "Things you want, and saving for them", "#/wishlist"],
    ["up", "Income", "Your jobs, paydays and saving plan", "#/money/income"],
    ["bill", "Bills", "Rent, internet, subscriptions", "#/money/bills"],
    ["wallet", "Accounts", "Cash, bank, mobile money", "#/money/accounts"],
    ["target", "Budgets", "Monthly limits", "#/money/budgets"],
    ["gear", "Settings", "Currency rates, backup, sign out", "#/settings"],
  ];
  return (
    <div className="more-page">
      <header className="page-head"><div><h1>More</h1><p>{mode === "cloud" ? `Signed in as ${user?.email}` : mode === "demo" ? "Demo mode: saved on this device only" : ""}{me.name ? "" : ""}</p></div></header>
      <ul className="more-list">
        {items.map(([i, t, s, h]) => <li key={h}><a href={h}><span className="mi"><Icon name={i} /></span><span><b>{t}</b><small>{s}</small></span><Icon name="next" size={18} /></a></li>)}
      </ul>
    </div>
  );
}

/* ── reports ── */
export function Reports({ ym }: { ym: string }) {
  const { txns, accounts, goals, me, plans } = useData();
  const now = today().slice(0, 7);
  const months = Array.from({ length: 6 }, (_, i) => addMonths(ym, i - 5));
  const rows = months.map((m) => ({ m, ...monthTotals(txns, m, accounts, goals, me) }));
  const max = Math.max(1, ...rows.map((r) => Math.max(r.income, r.expense)));
  const cur = rows[5], prev = rows[4];
  const cats = Object.entries(cur.byCat).sort((a, b) => b[1] - a[1]);
  const cmax = Math.max(1, ...cats.map(([, v]) => v));
  const rate = cur.income ? Math.round((Math.max(0, cur.saved) / cur.income) * 100) : 0;
  const lastDay = ym === now ? Number(today().slice(8)) : daysInMonth(ym);
  const areas: Record<string, { n: number; d: number }> = {};
  for (let i = 1; i <= lastDay; i++) { const d = `${ym}-${String(i).padStart(2, "0")}`; for (const p of plansOn(plans, d)) { const r = (areas[p.area] ??= { n: 0, d: 0 }); r.n++; if (isDoneOn(p, d)) r.d++; } }
  const planN = Object.values(areas).reduce((a, r) => a + r.n, 0), planD = Object.values(areas).reduce((a, r) => a + r.d, 0);
  const csv = () => {
    const head = "date,type,category,amount,currency,account,note";
    const names = Object.fromEntries(accounts.map((a) => [a.id, a.name]));
    const lines = txns.filter((t) => t.date.startsWith(ym)).sort((a, b) => a.date.localeCompare(b.date)).map((t) => [t.date, t.type, t.category, t.amount, txnCur(t, accounts, goals), names[t.accountId ?? ""] ?? "", (t.note ?? "").replace(/"/g, "'")].map((v) => `"${v}"`).join(","));
    const url = URL.createObjectURL(new Blob([[head, ...lines].join("\n")], { type: "text/csv" }));
    const a = document.createElement("a"); a.href = url; a.download = `mizan-${ym}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 3000);
  };
  const go2 = (m: string) => (location.hash = `#/reports/${m}`);
  return (
    <div className="reports">
      <header className="page-head">
        <div><h1>Reports</h1><p>Understand your money, and your time.</p></div>
        <button className="btn soft" onClick={csv}><Icon name="download" size={18} /> Export CSV</button>
      </header>
      <div className="month-pick">
        <button className="icon-btn" aria-label="Previous month" onClick={() => go2(addMonths(ym, -1))}><Icon name="back" /></button>
        <b>{fmtMonth(ym)}</b>
        <button className="icon-btn" aria-label="Next month" disabled={ym >= now} onClick={() => go2(addMonths(ym, 1))}><Icon name="next" /></button>
      </div>
      <section className="sum4">
        <div className="sum in"><small>Came in</small><b>{fmt(cur.income, me.base)}</b><em>{diff(cur.income, prev.income)}</em></div>
        <div className="sum out"><small>Spent</small><b>{fmt(cur.expense, me.base)}</b><em>{diff(cur.expense, prev.expense)}</em></div>
        <div className="sum saved"><small>Savings rate</small><b>{rate}%</b><em>{fmt(cur.saved, me.base)} saved</em></div>
        <div className="sum left"><small>Plans kept</small><b>{planN ? Math.round((planD / planN) * 100) : 0}%</b><em>{planD} of {planN}</em></div>
      </section>
      <div className="rep-grid">
        <section className="card">
          <h2>Last 6 months</h2>
          <div className="bars6" role="img" aria-label="Income and spending for the last 6 months">
            {rows.map((r) => (
              <div key={r.m} className={r.m === ym ? "cur" : ""}>
                <span className="b2"><i className="in" style={{ height: `${(r.income / max) * 100}%` }} title={`In ${fmt(r.income, me.base)}`} /><i className="out" style={{ height: `${(r.expense / max) * 100}%` }} title={`Spent ${fmt(r.expense, me.base)}`} /></span>
                <small>{new Date(r.m + "-01T12:00").toLocaleDateString(undefined, { month: "short" })}</small>
              </div>
            ))}
          </div>
          <p className="legend"><span><i className="in" />Came in</span><span><i className="out" />Spent</span></p>
        </section>
        <section className="card">
          <h2>Where it went</h2>
          {cats.length ? (
            <ul className="catbars">
              {cats.map(([c, v]) => (
                <li key={c}>
                  <span>{catEmoji(c)} {c}</span>
                  <span className="cb"><i style={{ width: `${(v / cmax) * 100}%` }} /></span>
                  <b>{fmt(v, me.base, { short: true })}</b>
                  <small>{Math.round((v / cur.expense) * 100)}%</small>
                </li>
              ))}
            </ul>
          ) : <Empty>No spending recorded this month.</Empty>}
        </section>
        <section className="card">
          <h2>Time by area of life</h2>
          {planN ? (
            <ul className="life">
              {(Object.entries(areas) as [Area, { n: number; d: number }][]).sort((a, b) => b[1].n - a[1].n).map(([a, r]) => (
                <li key={a} style={{ ["--c" as string]: AREAS[a].color }}>
                  <span>{AREAS[a].emoji} {AREAS[a].label}</span>
                  <span className="life-bar"><i style={{ width: `${(r.n / planN) * 100 * 2.2}%`, maxWidth: "100%" }}><i style={{ width: `${(r.d / r.n) * 100}%` }} /></i></span>
                  <small>{r.d}/{r.n}</small>
                </li>
              ))}
            </ul>
          ) : <Empty>No plans in this month.</Empty>}
        </section>
      </div>
    </div>
  );
}
const diff = (a: number, b: number) => (!b ? "" : `${a >= b ? "▲" : "▼"} ${Math.abs(Math.round(((a - b) / b) * 100))}% vs last month`);

/* ── shopping lists ── */
export function Lists() {
  const { lists, put, del, me } = useData();
  const [name, setName] = useState("");
  return (
    <div className="lists">
      <header className="page-head"><div><h1>Shopping lists</h1><p>Things you need, with what you expect to pay and what you paid.</p></div></header>
      <form className="new-list card" onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return; put("lists", { id: uid("l_"), name: name.trim(), emoji: "🛒", items: [], createdAt: nowIso() }); setName(""); }}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New list, e.g. Groceries, Eid, New flat" aria-label="New list name" />
        <button className="btn primary">Create</button>
      </form>
      <div className="list-grid">
        {lists.map((l) => <ListCard key={l.id} l={l} save={(x) => put("lists", x)} remove={() => confirm(`Delete "${l.name}"?`) && del("lists", l.id)} base={me.base} />)}
      </div>
      {!lists.length && <Empty icon="list">No lists yet.</Empty>}
    </div>
  );
}
function ListCard({ l, save, remove, base }: { l: ShopList; save: (l: ShopList) => void; remove: () => void; base: Currency }) {
  const [item, setItem] = useState("");
  const [price, setPrice] = useState("");
  const edit = useEdit();
  const est = l.items.reduce((a, i) => a + (i.est ?? 0), 0);
  const paid = l.items.filter((i) => i.done).reduce((a, i) => a + (i.actual ?? i.est ?? 0), 0);
  const setI = (id: string, p: Partial<ShopList["items"][number]>) => save({ ...l, items: l.items.map((i) => (i.id === id ? { ...i, ...p } : i)) });
  return (
    <section className="card shop">
      <div className="card-head">
        <h2>{l.emoji} {l.name}</h2>
        <button className="icon-btn" aria-label={`Delete ${l.name}`} onClick={remove}><Icon name="trash" size={17} /></button>
      </div>
      <p className="muted small">Expected {fmt(est, base)} · bought so far {fmt(paid, base)}{l.budget ? ` · budget ${fmt(l.budget, base)}` : ""}</p>
      {l.budget ? <Bar value={(est / l.budget) * 100} tone={est > l.budget ? "over" : "good"} /> : null}
      <ul className="shop-items">
        {l.items.map((i) => (
          <li key={i.id} className={i.done ? "done" : ""}>
            <button type="button" className={`tick ${i.done ? "on" : ""}`} aria-pressed={i.done} aria-label={`${i.done ? "Not bought" : "Bought"}: ${i.name}`} onClick={() => setI(i.id, { done: !i.done })}>{i.done && <Icon name="check" size={14} />}</button>
            <span className="si-name">{i.name}</span>
            <input className="si-price" inputMode="decimal" aria-label={`Price paid for ${i.name}`} placeholder={i.est ? String(i.est) : "Price"} value={i.actual ?? ""} onChange={(e) => setI(i.id, { actual: Number(e.target.value) || undefined })} />
            <button className="icon-btn xs" aria-label={`Remove ${i.name}`} onClick={() => save({ ...l, items: l.items.filter((x) => x.id !== i.id) })}><Icon name="x" size={14} /></button>
          </li>
        ))}
      </ul>
      <form className="shop-add" onSubmit={(e) => { e.preventDefault(); if (!item.trim()) return; save({ ...l, items: [...l.items, { id: uid("i"), name: item.trim(), est: Number(price) || undefined, done: false }] }); setItem(""); setPrice(""); }}>
        <input value={item} onChange={(e) => setItem(e.target.value)} placeholder="Add item" aria-label="Item" />
        <input value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Est. price" inputMode="decimal" aria-label="Estimated price" />
        <button className="btn soft sm">Add</button>
      </form>
      {paid > 0 && <button className="btn ghost sm" onClick={() => edit({ kind: "txn", type: "expense", date: today(), preset: { amount: paid, category: "Groceries", note: l.name } })}>Record {fmt(paid, base)} as an expense</button>}
    </section>
  );
}

/* ── settings ── */
export function Settings() {
  const data = useData();
  const { me, put, mode, user, signOutNow } = data;
  const [name, setName] = useState(me.name ?? "");
  const backup = () => {
    const out: Record<string, unknown> = { app: "mizan", exportedAt: nowIso() };
    for (const k of ["plans", "focus", "accounts", "txns", "budgets", "goals", "wishes", "bills", "lists", "settings"] as const) out[k] = data[k];
    const url = URL.createObjectURL(new Blob([JSON.stringify(out, null, 1)], { type: "application/json" }));
    const a = document.createElement("a"); a.href = url; a.download = `mizan-backup-${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 3000);
  };
  return (
    <div className="settings">
      <header className="page-head"><div><h1>Settings</h1></div></header>
      <section className="card">
        <h2>You</h2>
        <form className="row-form" onSubmit={(e) => { e.preventDefault(); put("settings", { ...me, name: name.trim() || undefined }); }}>
          <label className="f">What should MIZAN call you?<input value={name} onChange={(e) => setName(e.target.value)} /></label>
          <button className="btn soft">Save</button>
        </form>
        <fieldset className="f"><legend>Week starts on</legend>
          <span className="seg">{([[1, "Monday"], [0, "Sunday"]] as const).map(([v, l]) => <button type="button" key={v} className={me.weekStart === v ? "on" : ""} aria-pressed={me.weekStart === v} onClick={() => put("settings", { ...me, weekStart: v })}>{l}</button>)}</span>
        </fieldset>
      </section>
      <section className="card">
        <h2>Exchange rates</h2>
        <p className="muted small">Totals are shown in {me.base}. Set how many {me.base} one unit of each currency is worth; update them when rates move.</p>
        <div className="rates">
          {CURRENCIES.filter((c) => c !== me.base).map((c) => (
            <label key={c} className="f">1 {c} =
              <span className="amount-in"><input inputMode="decimal" defaultValue={me.rates[c] ?? ""} onBlur={(e) => { const v = Number(e.target.value); if (v > 0) put("settings", { ...me, rates: { ...me.rates, [c]: v } }); }} /><em>{me.base}</em></span>
            </label>
          ))}
        </div>
      </section>
      <section className="card">
        <h2>Your data</h2>
        {mode === "cloud" ? <p>Signed in as <b>{user?.email}</b>. Everything syncs to your private space in Firebase and works offline; changes upload when you're back online.</p>
          : <p><b>Demo mode.</b> {hasFirebase ? "" : "Firebase isn't connected yet, so this is example data saved on this device only."}</p>}
        <div className="btn-row">
          <button className="btn soft" onClick={backup}><Icon name="download" size={18} /> Download a backup</button>
          {mode === "cloud" && <button className="btn ghost danger" onClick={signOutNow}><Icon name="logout" size={18} /> Sign out</button>}
          {mode === "demo" && <button className="btn ghost danger" onClick={() => { if (confirm("Clear the demo data and start empty?")) { localStorage.removeItem("mizan-demo-v1"); location.reload(); } }}>Reset demo</button>}
        </div>
      </section>
      <section className="card">
        <h2>Put MIZAN on your phone</h2>
        <p className="muted">iPhone: open the site in Safari → Share → <b>Add to Home Screen</b>. Android: Chrome menu → <b>Install app</b>.</p>
      </section>
      <p className="center muted small"><Logo small /> Your money, in balance.</p>
      <p className="center muted small">Version {__BUILD__} UTC</p>
    </div>
  );
}

export function SignIn() {
  const { signIn, signInEmail, resetPassword, authError } = useData();
  const [email, setEmail] = useState(false);
  const [create, setCreate] = useState(false);
  const [f, setF] = useState({ name: "", email: "", pw: "" });
  const [msg, setMsg] = useState<{ ok?: boolean; text: string }>();
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg(undefined);
    const err = await signInEmail(f.email, f.pw, create, f.name);
    setBusy(false); if (err) setMsg({ text: err });
  };
  const FEATURES: [string, string, string][] = [["wallet", "Budget &", "track expenses"], ["target", "Reach your", "savings goals"], ["calendar", "Plan your", "days & weeks"], ["heart", "Wishlist &", "save together"], ["list", "Smart", "shopping lists"]];
  return (
    <main className="signin2">
      <header className="s2-top"><Logo /></header>
      <section className="s2-hero">
        <h1>Plan. Track. <span>Save.</span> Thrive.</h1>
        <p>A smart financial companion for a balanced and intentional life.</p>
        <i className="s2-rule" aria-hidden="true" />
        <img src="/art/signin-hero.jpg" alt="" className="s2-art" />
      </section>
      <section className="s2-card" aria-label="Sign in">
        <Mark size={84} className="s2-mark" />
        <h2 className="s2-name">MIZAN</h2>
        <p className="s2-sub"><i /><span lang="am">ሚዛን</span> · <span lang="ar">ميزان</span><i /></p>
        <h1>Your money and your days, in balance.</h1>
        <p className="s2-lead">Plan your days, weeks and months on one calendar. Track what you earn and spend, and save for the things you want.</p>
        {!email ? (
          <>
            <button className="btn s2-google" onClick={signIn}>
              <span className="g-badge"><svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg></span>
              Continue with Google <Icon name="arrow" size={18} />
            </button>
            <p className="s2-or"><span>or</span></p>
            <button className="btn s2-email" onClick={() => setEmail(true)}><Icon name="mail" size={20} /> Sign in with Email</button>
          </>
        ) : (
          <form className="s2-form" onSubmit={submit}>
            {create && <label className="f">Your name<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="given-name" /></label>}
            <label className="f">Email<input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="email" required /></label>
            <label className="f">Password<input type="password" value={f.pw} onChange={(e) => setF({ ...f, pw: e.target.value })} autoComplete={create ? "new-password" : "current-password"} minLength={6} required /></label>
            {msg && <p className={msg.ok ? "s2-ok" : "si-err"} role="alert">{msg.text}</p>}
            <button className="btn primary" disabled={busy}>{busy ? "One moment…" : create ? "Create account" : "Sign in"}</button>
            <div className="s2-links">
              <button type="button" className="link" onClick={() => { setCreate(!create); setMsg(undefined); }}>{create ? "I already have an account" : "New here? Create an account"}</button>
              {!create && <button type="button" className="link" onClick={async () => { if (!f.email) return setMsg({ text: "Type your email first, then tap “Forgot password”." }); const err = await resetPassword(f.email); setMsg(err ? { text: err } : { ok: true, text: `We sent a reset link to ${f.email}.` }); }}>Forgot password?</button>}
            </div>
            <button type="button" className="s2-back" onClick={() => { setEmail(false); setMsg(undefined); }}><Icon name="back" size={16} /> Other ways to sign in</button>
          </form>
        )}
        {authError && <p className="si-err" role="alert">Sign-in didn't work ({authError}). Try again.</p>}
        <p className="s2-note"><Icon name="shield" size={16} /> Your data is private to your account.</p>
      </section>
      <footer className="s2-foot">
        <ul>{FEATURES.map(([i, a, b]) => <li key={a}><Icon name={i} size={26} /><span>{a}<br />{b}</span></li>)}</ul>
        <p className="s2-script">Spend mindfully. Save purposefully. Live freely.</p>
      </footer>
    </main>
  );
}
