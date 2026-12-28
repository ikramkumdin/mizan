import type { Account, Bill, Budget, Col, Collections, Debt, Focus, Goal, IncomeSource, Plan, ShopList, Txn, Wish } from "./types";
import { nowIso, uid, ymd } from "./types";

type Out = { col: Col; d: Collections[Col] }[];
const at = (days: number) => { const d = new Date(); d.setDate(d.getDate() + days); return ymd(d); };
const dom = (day: number, monthOffset = 0) => { const n = new Date(); const d = new Date(n.getFullYear(), n.getMonth() + monthOffset, 1); d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return ymd(d); };
const c = nowIso();

export function starterData(): Out {
  const accounts: Account[] = [
    { id: "a_cash", name: "Cash", type: "cash", currency: "ETB", opening: 0, color: "#6f8f5f", createdAt: c },
    { id: "a_cbe", name: "CBE", type: "bank", currency: "ETB", opening: 0, color: "#7a4e8a", createdAt: c },
    { id: "a_telebirr", name: "telebirr", type: "mobile", currency: "ETB", opening: 0, color: "#2d7fc1", createdAt: c },
  ];
  return accounts.map((d) => ({ col: "accounts", d }));
}

export function demoData(): Out {
  const out: Out = [];
  const add = <K extends Col>(col: K, d: Collections[K]) => out.push({ col, d });
  const accounts: Account[] = [
    { id: "a_cash", name: "Cash", type: "cash", currency: "ETB", opening: 14200, color: "#6f8f5f", createdAt: c },
    { id: "a_cbe", name: "CBE", type: "bank", currency: "ETB", opening: 52000, color: "#7a4e8a", createdAt: c },
    { id: "a_telebirr", name: "telebirr", type: "mobile", currency: "ETB", opening: 9800, color: "#2d7fc1", createdAt: c },
    { id: "a_usd", name: "Payoneer", type: "bank", currency: "USD", opening: 420, color: "#c18b62", createdAt: c },
  ];
  accounts.forEach((a) => add("accounts", a));

  const goals: Goal[] = [
    { id: "g_mac", kind: "wish", name: "MacBook Air M4", emoji: "💻", target: 160000, currency: "ETB", targetDate: dom(28, 4), status: "active", createdAt: c },
    { id: "g_emergency", kind: "emergency", name: "Emergency fund", emoji: "🛟", target: 100000, currency: "ETB", accountId: "a_cbe", status: "active", createdAt: c },
    { id: "g_japan", kind: "travel", name: "Trip to Japan", emoji: "🗾", target: 3000, currency: "USD", targetDate: dom(1, 10), status: "active", createdAt: c },
  ];
  goals.push({ id: "g_ekub", kind: "ekub", name: "Office ekub", emoji: "👥", target: 60000, currency: "ETB", status: "active", createdAt: c,
    ekub: { amount: 5000, every: "month", start: dom(10, -3), members: 12, turn: dom(10, 2), payFrom: "a_cbe" }, targetDate: dom(10, 8) });
  goals.push(
    { id: "g_riding", kind: "hobby", name: "Horse riding lessons", emoji: "🐎", target: 18000, currency: "ETB", targetDate: dom(28, 3), status: "active", createdAt: c },
    { id: "g_kindle", kind: "wish", name: "Kindle Paperwhite", emoji: "📱", target: 14500, currency: "ETB", status: "spent", doneOn: at(-20), createdAt: at(-110) },
    { id: "g_lalibela", kind: "travel", name: "Lalibela at Genna", emoji: "⛰️", target: 25000, currency: "ETB", status: "reached", doneOn: at(-5), createdAt: at(-150) },
  );
  goals.forEach((g) => add("goals", g));

  const wishes: Wish[] = [
    { id: "w_mac", name: "MacBook Air M4", price: 160000, currency: "ETB", priority: "high", goalId: "g_mac", note: "For work and photo editing.", status: "want", createdAt: c },
    { id: "w_cam", name: "Mirrorless camera", price: 95000, currency: "ETB", priority: "medium", note: "Sony a6400 or similar.", status: "want", createdAt: c },
    { id: "trip_demo", name: "Trip: Simien Mountains", price: 38000, currency: "ETB", priority: "high", note: "A trip I'm planning in Hikaya.", status: "want", trip: { journalId: "demo", destination: "Simien Mountains", startDate: at(60) }, createdAt: c },
    { id: "w_kindle", name: "Kindle Paperwhite", price: 14500, currency: "ETB", priority: "low", goalId: "g_kindle", status: "bought", boughtOn: at(-20), createdAt: c },
  ];
  wishes.forEach((w) => add("wishes", w));

  const T = (type: Txn["type"], amount: number, category: string, date: string, accountId: string, more: Partial<Txn> = {}) =>
    add("txns", { id: uid("t_"), type, amount, category, date, accountId, createdAt: c, ...more });
  const sources: IncomeSource[] = [
    { id: "s_main", name: "Main job", emoji: "💼", amount: 300, currency: "USD", every: "month", day: 1, accountId: "a_cbe", active: true, createdAt: c,
      plan: [{ id: "pl1", goalId: "g_mac", mode: "amount", value: 8000 }, { id: "pl2", goalId: "g_emergency", mode: "percent", value: 10 }] },
    { id: "s_side", name: "Training contract", emoji: "🎓", amount: 12000, currency: "ETB", every: "month", day: 25, accountId: "a_telebirr", active: true, createdAt: c,
      plan: [{ id: "pl3", goalId: "g_emergency", mode: "percent", value: 20 }] },
    { id: "s_free", name: "Freelance", emoji: "🧑‍💻", amount: 300, currency: "USD", every: "irregular", accountId: "a_usd", active: true, createdAt: c, plan: [] },
  ];
  sources.forEach((x) => add("sources", x));
  for (const d of [-100, -70, -40]) add("txns", { id: uid("t_"), type: "saving", amount: 14500 / 3, category: "Savings", date: at(d), accountId: "a_cbe", goalId: "g_kindle", createdAt: c });
  add("txns", { id: uid("t_"), type: "expense", amount: 14500, category: "Shopping", date: at(-20), goalId: "g_kindle", wishId: "w_kindle", note: "Kindle Paperwhite", createdAt: c });
  for (const d of [-140, -110, -80, -50, -5]) add("txns", { id: uid("t_"), type: "saving", amount: 5000, category: "Savings", date: at(d), accountId: "a_telebirr", goalId: "g_lalibela", createdAt: c });
  add("txns", { id: uid("t_"), type: "saving", amount: 3000, category: "Savings", date: at(-12), accountId: "a_cbe", goalId: "g_riding", createdAt: c });
  for (const m of [-3, -2, -1, 0]) add("txns", { id: uid("t_"), type: "saving", amount: 5000, category: "Ekub", date: dom(10, m), accountId: "a_cbe", goalId: "g_ekub", note: `Office ekub round ${m + 4}`, createdAt: c });
  const debts: Debt[] = [
    { id: "d_dawit", kind: "owe", who: "Dawit", amount: 20000, currency: "ETB", date: at(-40), due: at(12), note: "Laptop repair", createdAt: c },
    { id: "d_hana", kind: "owed", who: "Hana", amount: 6000, currency: "ETB", date: at(-15), due: at(-2), createdAt: c },
  ];
  debts.forEach((d) => add("debts", d));
  T("debt", 20000, "Started", at(-40), "a_cbe", { debtId: "d_dawit", flow: "in", note: "Borrowed from Dawit" });
  T("debt", 8000, "Paid back", at(-10), "a_cbe", { debtId: "d_dawit", flow: "out", note: "Dawit" });
  T("debt", 6000, "Started", at(-15), "a_cash", { debtId: "d_hana", flow: "out", note: "Lent to Hana" });
  for (const m of [-2, -1, 0]) {
    T("income", 300 * 157, "Salary", dom(1, m), "a_cbe", { note: "Converted from USD", sourceId: "s_main", orig: { amount: 300, currency: "USD" } });
    if (m < 0) T("income", 12000, "Salary", dom(25, m), "a_telebirr", { sourceId: "s_side" });
    T("expense", 15000, "Rent", dom(5, m), "a_cbe", { billId: "b_rent" });
    T("saving", 8000, "Savings", dom(2, m), "a_cbe", { goalId: "g_mac", note: "Monthly MacBook saving" });
    T("saving", 5000, "Savings", dom(2, m), "a_cbe", { goalId: "g_emergency" });
    T("saving", 50, "Savings", dom(3, m), "a_usd", { goalId: "g_japan" });
    if (m < 0) {
      T("expense", 1500, "Phone & internet", dom(10, m), "a_telebirr", { billId: "b_net" });
      T("income", 300, "Freelance", dom(18, m), "a_usd", { note: "Terraform review", sourceId: "s_free" });
    }
  }
  const spend: [string, number, string, number][] = [
    ["Groceries", 2300, "a_cash", -1], ["Coffee", 180, "a_cash", -1], ["Transport", 450, "a_telebirr", -2], ["Food", 850, "a_telebirr", -3],
    ["Fun", 1200, "a_cbe", -4], ["Giving", 1000, "a_cash", -5], ["Groceries", 1900, "a_cash", -7], ["Transport", 300, "a_telebirr", -8],
    ["Coffee", 140, "a_cash", -9], ["Health", 650, "a_cbe", -11], ["Shopping", 3200, "a_cbe", -13], ["Food", 1250, "a_telebirr", -15],
    ["Groceries", 2600, "a_cash", -18], ["Transport", 520, "a_telebirr", -22], ["Food", 900, "a_cash", -26], ["Shopping", 2400, "a_cbe", -33],
    ["Groceries", 2100, "a_cash", -38], ["Fun", 900, "a_cbe", -45], ["Education", 3500, "a_cbe", -50], ["Coffee", 160, "a_cash", 0],
  ];
  for (const [cat, amt, acc, day] of spend) T("expense", amt, cat, at(day), acc);
  T("transfer", 3000, "Transfer", at(-6), "a_cbe", { toAccountId: "a_cash", note: "ATM" });

  const budgets: [string, number][] = [["Food", 6000], ["Groceries", 9000], ["Transport", 2500], ["Shopping", 5000], ["Coffee", 800], ["Fun", 2500], ["Giving", 2000], ["Health", 2000]];
  budgets.forEach(([category, amount]) => add("budgets", { id: uid("bu_"), category, amount, createdAt: c } as Budget));

  const bills: Bill[] = [
    { id: "b_rent", name: "Rent", amount: 15000, currency: "ETB", category: "Rent", every: "month", day: 5, accountId: "a_cbe", paid: {}, createdAt: c },
    { id: "b_net", name: "Home internet", amount: 1500, currency: "ETB", category: "Phone & internet", every: "month", day: 10, accountId: "a_telebirr", paid: {}, createdAt: c },
    { id: "b_gym", name: "Gym", amount: 1200, currency: "ETB", category: "Health", every: "month", day: 1, accountId: "a_cash", paid: {}, createdAt: c },
    { id: "b_spotify", name: "Spotify", amount: 6, currency: "USD", category: "Subscriptions", every: "month", day: 22, accountId: "a_usd", paid: {}, createdAt: c },
  ];
  const ym = (m: number) => dom(1, m).slice(0, 7);
  bills[0].paid = { [ym(-2)]: "x", [ym(-1)]: "x", [ym(0)]: "x" };
  bills[1].paid = { [ym(-2)]: "x", [ym(-1)]: "x" };
  bills.forEach((b) => add("bills", b));

  const P = (title: string, date: string, area: Plan["area"], more: Partial<Plan> = {}) =>
    add("plans", { id: uid("p_"), title, date, area, repeat: "none", done: false, createdAt: c, ...more });
  P("Morning run", at(-20), "health", { start: "06:30", end: "07:15", repeat: "weekdays", doneOn: [at(-1), at(-2), at(-3)] });
  P("Team stand-up", at(-20), "work", { start: "10:00", end: "10:15", repeat: "weekdays" });
  P("Deep work: infra tickets", at(-20), "work", { start: "10:30", end: "13:00", repeat: "weekdays" });
  P("Read 20 pages", at(-20), "learning", { start: "21:00", repeat: "daily", doneOn: [at(-1), at(-2)] });
  P("Call Mom", at(-14), "family", { start: "19:00", repeat: "weekly" });
  P("Weekly groceries", at(-12), "home", { start: "10:00", repeat: "weekly" });
  P("Review budget", at(-12), "money", { start: "20:00", repeat: "weekly" });
  P("Detection engineering course: module 4", at(0), "learning", { start: "17:00", end: "18:30" });
  P("Dentist", at(2), "health", { start: "15:00" });
  P("Coffee with Hana", at(1), "life", { start: "16:30" });
  P("Ship MIZAN planner", at(3), "work", { notes: "Calendar, day sheet, money on the calendar." });
  P("Family lunch", at(5), "family", { start: "13:00" });
  P("Weekend hike: Entoto", at(6), "life", { start: "07:00" });
  P("Plan the trip to Omo Valley", at(9), "travel", { notes: "Book the flight to Jinka, find a guide." });
  P("Renew passport", at(-2), "life", { done: true });

  const wk = (() => { const d = new Date(); const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return `${t.getUTCFullYear()}-W${String(Math.ceil(((+t - +y0) / 864e5 + 1) / 7)).padStart(2, "0")}`; })();
  const F = (scope: Focus["scope"], key: string, text: string, done = false) => add("focus", { id: uid("f_"), scope, key, text, done, createdAt: c });
  F("month", dom(1).slice(0, 7), "Save 13,000 ETB toward goals", true);
  F("month", dom(1).slice(0, 7), "Finish the detection engineering course");
  F("month", dom(1).slice(0, 7), "No eating out on weekdays");
  F("week", wk, "Ship the MIZAN planner");
  F("week", wk, "3 runs");
  F("day", at(0), "Finish module 4 before dinner");

  const more: ShopList[] = [
    { id: "l_eid", name: "Clothes for the holiday", emoji: "👗", kind: "clothes", forWho: "Me", needBy: at(10), budget: 6000, createdAt: c,
      items: [{ id: uid("i"), name: "White shirt", est: 1800, done: false }, { id: uid("i"), name: "Shoes", est: 3500, done: false }] },
    { id: "l_hana", name: "Birthday gift for Hana", emoji: "🎁", kind: "gift", forWho: "Hana", needBy: at(4), budget: 3000, createdAt: c,
      items: [{ id: uid("i"), name: "Book: Atomic Habits", est: 900, done: true, actual: 850 }, { id: uid("i"), name: "Flowers", est: 600, done: false }, { id: uid("i"), name: "Card", est: 100, done: false }] },
    { id: "l_home", name: "New lamp and curtains", emoji: "🏠", kind: "home", forWho: "Family", needBy: at(25), createdAt: c,
      items: [{ id: uid("i"), name: "Floor lamp", est: 4200, done: false }, { id: uid("i"), name: "Curtains (2)", est: 3800, done: false }] },
  ];
  more.forEach((l) => add("lists", l));
  const list: ShopList = {
    id: "l_groceries", name: "Groceries", emoji: "🧺", kind: "groceries", forWho: "Family", needBy: at(1), budget: 2500, createdAt: c,
    items: [
      { id: uid("i"), name: "Teff (5 kg)", est: 650, done: false },
      { id: uid("i"), name: "Onions & tomatoes", est: 250, done: true, actual: 230 },
      { id: uid("i"), name: "Olive oil", est: 900, done: false },
      { id: uid("i"), name: "Coffee beans", est: 400, done: false },
    ],
  };
  add("lists", list);
  return out;
}
