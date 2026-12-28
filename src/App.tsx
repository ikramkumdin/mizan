import { useData } from "./store";
import { EditProvider, useEdit } from "./forms";
import { useRoute } from "./router";
import { hasFirebase } from "./firebase";
import { Icon, Logo, Scale } from "./ui";
import { today } from "./types";
import Overview from "./pages/Overview";
import Calendar from "./pages/Calendar";
import Money from "./pages/Money";
import Savings from "./pages/Savings";
import { MoreMenu, Reports, Settings, SignIn } from "./pages/More";
import Shopping from "./pages/Shopping";
import MonthPlanPage from "./pages/MonthPlan";

const NAV: [string, string, string, string][] = [
  ["home", "Overview", "overview", "#/"],
  ["plan", "Plan", "calendar", "#/plan"],
  ["money", "Money", "money", "#/money"],
  ["savings", "Savings", "savings", "#/savings"],
];
const MORE: [string, string, string, string][] = [
  ["month", "Monthly plan", "flag", "#/month"],
  ["reports", "Reports", "chart", "#/reports"],
  ["lists", "Shopping", "list", "#/lists"],
  ["wishlist", "Wishlist", "heart", "#/wishlist"],
  ["settings", "Settings", "gear", "#/settings"],
];
const isDay = (s?: string) => !!s && /^\d{4}-\d\d-\d\d$/.test(s);
const isMonth = (s?: string) => !!s && /^\d{4}-\d\d$/.test(s);

export default function App() {
  const { ready, mode } = useData();
  if (!ready) return <div className="loading"><Scale size={64} className="spin" /><p>Opening MIZAN…</p></div>;
  if (mode === "signedOut") return <SignIn />;
  return <EditProvider><Shell /></EditProvider>;
}

function Shell() {
  const { mode, me, user, authError } = useData();
  const edit = useEdit();
  const r = useRoute();
  const page = r[0] || "home";
  const t = today();
  let body;
  if (page === "plan") body = <Calendar view={(["month", "week", "day"].includes(r[1]) ? r[1] : "month") as "month"} day={isDay(r[2]) ? r[2] : t} />;
  else if (page === "money") body = <Money tab={(["activity", "income", "accounts", "budgets", "bills", "debts"].includes(r[1]) ? r[1] : "activity") as "activity"} ym={isMonth(r[2]) ? r[2] : t.slice(0, 7)} />;
  else if (page === "savings") body = <Savings />;
  else if (page === "wishlist") body = <Savings show="wishes" />;
  else if (page === "month") body = <MonthPlanPage key={r[1]} ym={isMonth(r[1]) ? r[1] : t.slice(0, 7)} />;
  else if (page === "reports") body = <Reports ym={isMonth(r[1]) ? r[1] : t.slice(0, 7)} />;
  else if (page === "lists") body = <Shopping />;
  else if (page === "settings") body = <Settings />;
  else if (page === "more") body = <MoreMenu />;
  else body = <Overview />;
  const on = (k: string) => (k === page || (k === "money" && false) ? "on" : "");
  const moreOn = ["more", "reports", "lists", "settings", "wishlist", "month"].includes(page);
  const addDate = page === "plan" && isDay(r[2]) ? r[2] : undefined;
  const initials = (me.name ?? user?.displayName ?? "M").trim()[0]?.toUpperCase();

  return (
    <div className="shell">
      <aside className="side">
        <a href="#/" className="side-brand" aria-label="MIZAN home"><Logo stacked /></a>
        <button className="btn primary side-add" onClick={() => edit({ kind: "quick", date: addDate })}><Icon name="plus" size={18} /> Add New</button>
        <nav aria-label="Main">
          {NAV.map(([k, l, i, h]) => <a key={k} href={h} className={`nav ${on(k)}`} aria-current={on(k) ? "page" : undefined}><Icon name={i} /> {l}</a>)}
          <span className="nav-sep" />
          {MORE.map(([k, l, i, h]) => <a key={k} href={h} className={`nav ${on(k)}`} aria-current={on(k) ? "page" : undefined}><Icon name={i} /> {l}</a>)}
        </nav>
        <div className="side-art" aria-hidden="true"><img src="/art/side-castle.jpg" alt="" /></div>
        <p className="side-tag">Spend mindfully.<br />Save purposefully.<br />Live freely.</p>
      </aside>

      <header className="phone-top">
        <a href="#/" aria-label="MIZAN home"><Logo small /></a>
        <a href="#/settings" className="avatar" aria-label="Settings">{user?.photoURL ? <img src={user.photoURL} alt="" referrerPolicy="no-referrer" /> : initials}</a>
      </header>

      <main className="main">
        <div className="top-art" aria-hidden="true" />
        <a href="#/settings" className="desk-avatar" aria-label="Settings">{user?.photoURL ? <img src={user.photoURL} alt="" referrerPolicy="no-referrer" /> : initials}</a>
        {mode === "demo" && (
          <p className="demo-bar"><Icon name="sun" size={16} /> {hasFirebase ? "Demo" : "Demo mode: example data, saved on this device only. Connect Firebase to sync."}</p>
        )}
        {authError && <p className="demo-bar err" role="alert">Something went wrong syncing: {authError}. Your changes are kept on this device.</p>}
        {body}
      </main>

      {page !== "month" && <button className="fab" aria-label="Add" onClick={() => edit({ kind: "quick", date: addDate })}><Icon name="plus" size={26} /></button>}
      <nav className="tabs" aria-label="Main">
        {NAV.map(([k, l, i, h]) => <a key={k} href={h} className={on(k)} aria-current={on(k) ? "page" : undefined}><Icon name={i} size={22} /><span>{l}</span></a>)}
        <a href="#/more" className={moreOn ? "on" : ""} aria-current={moreOn ? "page" : undefined}><Icon name="more" size={22} /><span>More</span></a>
      </nav>
    </div>
  );
}
