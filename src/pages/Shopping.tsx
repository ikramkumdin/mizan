import { useState } from "react";
import { useData } from "../store";
import { useEdit } from "../forms";
import { Bar, Empty, Icon, Sheet } from "../ui";
import { SHOP_KINDS, nowIso, today, uid, type ShopKind, type ShopList } from "../types";
import { fmt } from "../lib/money";
import { addDays, diffDays, fmtDay } from "../lib/dates";

type Group = "date" | "kind" | "who";
const kindOf = (l: ShopList): ShopKind => l.kind ?? (/grocer/i.test(l.name) ? "groceries" : "other");
const est = (l: ShopList) => l.items.reduce((a, i) => a + (i.est ?? 0), 0);
const spent = (l: ShopList) => l.items.filter((i) => i.done).reduce((a, i) => a + (i.actual ?? i.est ?? 0), 0);
const isDone = (l: ShopList) => l.items.length > 0 && l.items.every((i) => i.done);

function when(d: string | undefined, t: string) {
  if (!d) return { label: "Any time", tone: "" };
  const n = diffDays(t, d);
  if (n < 0) return { label: `${-n} day${n === -1 ? "" : "s"} late`, tone: "late" };
  if (n === 0) return { label: "Today", tone: "soon" };
  if (n === 1) return { label: "Tomorrow", tone: "soon" };
  if (n < 7) return { label: `In ${n} days`, tone: "soon" };
  return { label: fmtDay(d, { day: "numeric", month: "short" }), tone: "" };
}

export default function Shopping() {
  const { lists, me } = useData();
  const [group, setGroup] = useState<Group>(() => (localStorage.getItem("mizan-shop-group") as Group) || "date");
  const [open, setOpen] = useState<string | null>(null);
  const [editing, setEditing] = useState<ShopList | "new" | null>(null);
  const t = today();
  const setG = (g: Group) => { setGroup(g); localStorage.setItem("mizan-shop-group", g); };
  const active = lists.filter((l) => !isDone(l));
  const done = lists.filter(isDone);

  const groups: { key: string; title: string; sub?: string; items: ShopList[] }[] = [];
  if (group === "date") {
    const in7 = addDays(t, 7), in31 = addDays(t, 31);
    const b = (title: string, f: (l: ShopList) => boolean, sub?: string) => groups.push({ key: title, title, sub, items: active.filter(f).sort((a, c) => (a.needBy ?? "9").localeCompare(c.needBy ?? "9")) });
    b("Late", (l) => !!l.needBy && l.needBy < t);
    b("This week", (l) => !!l.needBy && l.needBy >= t && l.needBy <= in7, "Next 7 days");
    b("This month", (l) => !!l.needBy && l.needBy > in7 && l.needBy <= in31);
    b("Later", (l) => !!l.needBy && l.needBy > in31);
    b("Any time", (l) => !l.needBy);
  } else if (group === "kind") {
    for (const k of Object.keys(SHOP_KINDS) as ShopKind[]) groups.push({ key: k, title: `${SHOP_KINDS[k].emoji} ${SHOP_KINDS[k].label}`, items: active.filter((l) => kindOf(l) === k) });
  } else {
    const who = [...new Set(active.map((l) => l.forWho || "Me"))].sort((a, b) => (a === "Me" ? -1 : b === "Me" ? 1 : a.localeCompare(b)));
    for (const w of who) groups.push({ key: w, title: w === "Me" ? "For me" : `For ${w}`, items: active.filter((l) => (l.forWho || "Me") === w) });
  }
  const shown = groups.filter((g) => g.items.length);
  const totalLeft = active.reduce((a, l) => a + Math.max(0, est(l) - spent(l)), 0);
  const current = lists.find((l) => l.id === open);

  return (
    <div className="shopping">
      <header className="page-head">
        <div>
          <h1>Shopping</h1>
          <p>{active.length ? `${active.length} list${active.length > 1 ? "s" : ""} open · about ${fmt(totalLeft, me.base)} still to buy` : "What you need, grouped your way."}</p>
        </div>
        <button className="btn primary" onClick={() => setEditing("new")}><Icon name="plus" size={18} /> New list</button>
      </header>

      <div className="shop-bar">
        <span className="seg" role="tablist" aria-label="Group lists">
          {([["date", "By date"], ["kind", "By type"], ["who", "For who"]] as const).map(([g, l]) => (
            <button key={g} role="tab" aria-selected={group === g} className={group === g ? "on" : ""} onClick={() => setG(g)}>{l}</button>
          ))}
        </span>
        <button className="btn primary sm phone-only" onClick={() => setEditing("new")} aria-label="New list"><Icon name="plus" size={16} /> New</button>
      </div>

      {shown.map((g) => (
        <section key={g.key} className="shop-group">
          <h2 className="shop-gh">{g.title} <small>{g.items.length}</small></h2>
          <div className="shop-cards">
            {g.items.map((l) => <ListCard key={l.id} l={l} onOpen={() => setOpen(l.id)} />)}
          </div>
        </section>
      ))}
      {!active.length && <Empty icon="list">No open lists. Make one for groceries, a gift, clothes for a holiday… and give it a date so it shows on your calendar.</Empty>}

      {done.length > 0 && (
        <details className="bought shop-done">
          <summary>All bought ({done.length})</summary>
          <div className="shop-cards">{done.map((l) => <ListCard key={l.id} l={l} onOpen={() => setOpen(l.id)} />)}</div>
        </details>
      )}

      {current && <ListSheet l={current} close={() => setOpen(null)} edit={() => { setEditing(current); setOpen(null); }} />}
      {editing && <ListForm l={editing === "new" ? undefined : editing} close={() => setEditing(null)} opened={(id) => setOpen(id)} />}
    </div>
  );
}

function ListCard({ l, onOpen }: { l: ShopList; onOpen: () => void }) {
  const { me } = useData();
  const k = SHOP_KINDS[kindOf(l)];
  const n = l.items.length, got = l.items.filter((i) => i.done).length;
  const w = when(l.needBy, today());
  const left = l.items.filter((i) => !i.done);
  return (
    <button className={`shop-card ${isDone(l) ? "all" : ""}`} style={{ ["--k" as string]: k.color }} onClick={onOpen} aria-label={`Open ${l.name}`}>
      <span className="sc-top">
        <span className="sc-emoji">{l.emoji || k.emoji}</span>
        <span className={`sc-when ${w.tone}`}><Icon name="calendar" size={13} /> {w.label}</span>
      </span>
      <b className="sc-name">{l.name}</b>
      <span className="sc-meta">{k.label}{l.forWho ? ` · for ${l.forWho === "Me" ? "me" : l.forWho}` : ""}</span>
      <span className="sc-items">
        {left.slice(0, 3).map((i) => <span key={i.id}>{i.name}</span>)}
        {left.length > 3 && <em>+{left.length - 3} more</em>}
        {!left.length && n > 0 && <span className="sc-allgot">✓ Everything bought</span>}
        {!n && <em>No items yet</em>}
      </span>
      <span className="sc-foot">
        <Bar value={n ? (got / n) * 100 : 0} tone="good" />
        <small>{got}/{n} · {fmt(est(l), me.base, { short: true })}{l.budget ? ` of ${fmt(l.budget, me.base, { short: true })}` : ""}</small>
      </span>
    </button>
  );
}

function ListSheet({ l, close, edit }: { l: ShopList; close: () => void; edit: () => void }) {
  const { put, del, me } = useData();
  const editTxn = useEdit();
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const save = (x: ShopList) => put("lists", x);
  const setI = (id: string, p: Partial<ShopList["items"][number]>) => save({ ...l, items: l.items.map((i) => (i.id === id ? { ...i, ...p } : i)) });
  const k = SHOP_KINDS[kindOf(l)];
  const paid = spent(l), e = est(l);
  const items = [...l.items].sort((a, b) => Number(a.done) - Number(b.done));
  return (
    <Sheet title={<span className="ls-title">{l.emoji || k.emoji} {l.name}</span>} onClose={close}>
      <div className="ls">
        <p className="ls-meta">
          <span className="ls-chip" style={{ ["--k" as string]: k.color }}>{k.label}</span>
          {l.forWho && <span className="ls-chip plain">For {l.forWho === "Me" ? "me" : l.forWho}</span>}
          <span className="ls-chip plain"><Icon name="calendar" size={13} /> {l.needBy ? fmtDay(l.needBy, { weekday: "short", day: "numeric", month: "short" }) : "Any time"}</span>
          <button className="link" onClick={edit}>Edit</button>
        </p>
        <div className="ls-sum">
          <span><small>Expected</small><b>{fmt(e, me.base)}</b></span>
          <span><small>Bought so far</small><b>{fmt(paid, me.base)}</b></span>
          {l.budget ? <span><small>Budget</small><b className={e > l.budget ? "neg" : ""}>{fmt(l.budget, me.base)}</b></span> : null}
        </div>
        <ul className="shop-items">
          {items.map((i) => (
            <li key={i.id} className={i.done ? "done" : ""}>
              <button type="button" className={`tick ${i.done ? "on" : ""}`} aria-pressed={i.done} aria-label={`${i.done ? "Not bought" : "Bought"}: ${i.name}`} onClick={() => setI(i.id, { done: !i.done })}>{i.done && <Icon name="check" size={14} />}</button>
              <span className="si-name">{i.name}{i.est && !i.done ? <small> · about {fmt(i.est, me.base)}</small> : null}</span>
              <input className="si-price" inputMode="decimal" aria-label={`Price paid for ${i.name}`} placeholder={i.done ? (i.est ? String(i.est) : "Paid") : "Paid"} value={i.actual ?? ""} onChange={(ev) => setI(i.id, { actual: Number(ev.target.value) || undefined, done: ev.target.value ? true : i.done })} />
              <button className="icon-btn xs" aria-label={`Remove ${i.name}`} onClick={() => save({ ...l, items: l.items.filter((x) => x.id !== i.id) })}><Icon name="x" size={14} /></button>
            </li>
          ))}
        </ul>
        <form className="shop-add" onSubmit={(ev) => { ev.preventDefault(); if (!name.trim()) return; save({ ...l, items: [...l.items, { id: uid("i"), name: name.trim(), est: Number(price) || undefined, done: false }] }); setName(""); setPrice(""); }}>
          <input value={name} onChange={(ev) => setName(ev.target.value)} placeholder="Add an item" aria-label="Item" />
          <input value={price} onChange={(ev) => setPrice(ev.target.value)} placeholder="About" inputMode="decimal" aria-label="Expected price" />
          <button className="btn soft sm">Add</button>
        </form>
        <div className="sheet-foot">
          <button type="button" className="btn ghost danger" onClick={async () => { if (confirm(`Delete "${l.name}"?`)) { await del("lists", l.id); close(); } }}><Icon name="trash" size={16} /> Delete</button>
          <span className="grow" />
          {paid > 0 && <button type="button" className="btn primary" onClick={() => { editTxn({ kind: "txn", type: "expense", date: today(), preset: { amount: paid, category: kindOf(l) === "groceries" ? "Groceries" : kindOf(l) === "gift" ? "Family" : kindOf(l) === "health" ? "Health" : "Shopping", note: l.name } }); close(); }}>Record {fmt(paid, me.base, { short: true })} spent</button>}
        </div>
      </div>
    </Sheet>
  );
}

function ListForm({ l, close, opened }: { l?: ShopList; close: () => void; opened: (id: string) => void }) {
  const { put, lists } = useData();
  const [f, setF] = useState<ShopList>(l ?? { id: uid("l_"), name: "", emoji: "", kind: "groceries", forWho: "Me", items: [], createdAt: nowIso() });
  const [budget, setBudget] = useState(f.budget ? String(f.budget) : "");
  const people = [...new Set(["Me", "Family", ...lists.map((x) => x.forWho).filter(Boolean) as string[]])];
  const [other, setOther] = useState(f.forWho && !people.includes(f.forWho) ? f.forWho : "");
  const set = <K extends keyof ShopList>(k: K, v: ShopList[K]) => setF((x) => ({ ...x, [k]: v }));
  return (
    <Sheet title={l ? "Edit list" : "New shopping list"} onClose={close}>
      <form className="form" onSubmit={async (e) => {
        e.preventDefault();
        const kind = f.kind ?? "other";
        const name = f.name.trim() || SHOP_KINDS[kind].label;
        await put("lists", { ...f, name, emoji: f.emoji || SHOP_KINDS[kind].emoji, forWho: f.forWho || undefined, needBy: f.needBy || undefined, budget: Number(budget) || undefined });
        close(); if (!l) opened(f.id);
      }}>
        <fieldset className="f"><legend>What's it for?</legend>
          <span className="chips">
            {(Object.keys(SHOP_KINDS) as ShopKind[]).map((k) => (
              <button type="button" key={k} className={`chip area ${f.kind === k ? "on" : ""}`} style={{ ["--c" as string]: SHOP_KINDS[k].color }} aria-pressed={f.kind === k} onClick={() => setF((x) => ({ ...x, kind: k, emoji: SHOP_KINDS[k].emoji }))}>{SHOP_KINDS[k].emoji} {SHOP_KINDS[k].label}</button>
            ))}
          </span>
        </fieldset>
        <label className="f">Name<input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder={f.kind === "gift" ? "e.g. Birthday gift for Hana" : f.kind === "clothes" ? "e.g. Clothes for the holiday" : "e.g. Weekly groceries"} /></label>
        <fieldset className="f"><legend>For who?</legend>
          <span className="chips">
            {people.map((p) => <button type="button" key={p} className={`chip ${f.forWho === p ? "on" : ""}`} aria-pressed={f.forWho === p} onClick={() => { set("forWho", p); setOther(""); }}>{p}</button>)}
            <input className="chip-input" value={other} onChange={(e) => { setOther(e.target.value); set("forWho", e.target.value); }} placeholder="Someone else…" aria-label="Someone else" />
          </span>
        </fieldset>
        <div className="row2">
          <label className="f">Need it by<input type="date" value={f.needBy ?? ""} onChange={(e) => set("needBy", e.target.value)} /></label>
          <label className="f">Budget (optional)<input inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="0" /></label>
        </div>
        <div className="sheet-foot"><span className="grow" /><button className="btn primary">{l ? "Save" : "Create list"}</button></div>
      </form>
    </Sheet>
  );
}
