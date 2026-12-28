// ── MIZAN data model. Every collection lives under users/{uid}/<collection> in Firestore. ──

export type Area = "work" | "life" | "travel" | "health" | "family" | "learning" | "faith" | "money" | "home";
export const AREAS: Record<Area, { label: string; emoji: string; color: string }> = {
  work: { label: "Work", emoji: "💼", color: "#3f6b8a" },
  life: { label: "Life", emoji: "🌿", color: "#6f8f5f" },
  travel: { label: "Travel", emoji: "✈️", color: "#2f8fb3" },
  health: { label: "Health", emoji: "🏃", color: "#c0705a" },
  family: { label: "Family", emoji: "🏡", color: "#c18b62" },
  learning: { label: "Learning", emoji: "📚", color: "#7a6aa6" },
  faith: { label: "Faith", emoji: "🤲", color: "#3f8a7d" },
  money: { label: "Money", emoji: "💰", color: "#b8913a" },
  home: { label: "Home", emoji: "🧺", color: "#8a7f6f" },
};

export type Repeat = "none" | "daily" | "weekdays" | "weekly" | "monthly";
export const REPEATS: Record<Repeat, string> = { none: "Once", daily: "Every day", weekdays: "Weekdays", weekly: "Every week", monthly: "Every month" };

export type Plan = {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD (first day for repeats)
  start?: string; // HH:MM
  end?: string;
  area: Area;
  notes?: string;
  repeat: Repeat;
  done: boolean; // one-off plans
  doneOn?: string[]; // repeating plans: days ticked off
  skipOn?: string[]; // repeating plans: days removed
  until?: string; // repeating plans stop after this day
  createdAt: string;
};

export type Focus = { id: string; scope: "day" | "week" | "month"; key: string; text: string; done: boolean; createdAt: string };

export type Currency = "ETB" | "USD" | "EUR" | "SAR" | "AED" | "GBP";
export const CURRENCIES: Currency[] = ["ETB", "USD", "EUR", "SAR", "AED", "GBP"];

export type AccountType = "cash" | "bank" | "mobile" | "card";
export type Account = { id: string; name: string; type: AccountType; currency: Currency; opening: number; color: string; archived?: boolean; createdAt: string };

export type TxnType = "income" | "expense" | "transfer" | "saving" | "debt";
export type Txn = {
  id: string;
  type: TxnType;
  amount: number; // in the account's currency
  accountId?: string; // from (expense, transfer, saving) or to (income); empty when paid from a goal
  toAccountId?: string; // transfer
  toAmount?: number; // transfer between currencies
  category: string;
  date: string;
  note?: string;
  goalId?: string; // saving into a goal, or a purchase paid from a goal
  sourceId?: string; // income: which job or client paid it
  debtId?: string; // debt: borrowing, lending or a repayment
  flow?: "in" | "out"; // debt: money into or out of the account
  orig?: { amount: number; currency: Currency }; // income paid in another currency and converted (e.g. USD salary into birr)
  billId?: string;
  wishId?: string;
  createdAt: string;
};

/** a job, client or other regular income, with a plan for what to save from each payment */
export type IncomeSource = {
  id: string;
  name: string;
  emoji: string;
  amount: number; // expected per payment
  currency: Currency; // what they pay in (can differ from the account)
  every: "month" | "twice" | "week" | "irregular";
  day?: number; // payday for monthly (and the first payday for twice a month)
  day2?: number; // second payday for twice a month
  accountId?: string; // where it usually lands
  plan: { id: string; goalId: string; mode: "percent" | "amount"; value: number }[];
  active: boolean;
  createdAt: string;
};

export type Budget = { id: string; category: string; amount: number; createdAt: string }; // monthly, in ETB

export type GoalKind = "emergency" | "ekub" | "future" | "travel" | "hobby" | "wish" | "other";
export const GOAL_KINDS: Record<GoalKind, { label: string; emoji: string; hint: string }> = {
  emergency: { label: "Emergency fund", emoji: "🛟", hint: "For the unexpected: job loss, health, repairs." },
  ekub: { label: "Ekub", emoji: "👥", hint: "Your ekub group: pay every round, and get the whole pot on your turn." },
  future: { label: "Future & retirement", emoji: "🌅", hint: "Long-term money for later in life." },
  travel: { label: "Travel", emoji: "✈️", hint: "Trips, holidays and places you want to see." },
  hobby: { label: "Hobbies", emoji: "🎨", hint: "Gear, classes and the things you love doing." },
  wish: { label: "Things I want", emoji: "🎁", hint: "Saving for something on your wishlist." },
  other: { label: "Other goals", emoji: "🎯", hint: "School fees, a car, anything else." },
};

export type Goal = {
  id: string;
  kind?: GoalKind;
  name: string;
  emoji: string;
  target: number;
  currency: Currency;
  targetDate?: string;
  accountId?: string; // the bank account where this goal's money is kept
  ekub?: Ekub; // set when this goal is an ekub
  status: "active" | "reached" | "spent"; // reached: done and the money is kept · spent: done and the money was used
  doneOn?: string; // the day you finished it
  createdAt: string;
};

/** Ekub: a savings group. Everyone pays the same amount each round; each round one member gets the whole pot. */
export type Ekub = {
  amount: number; // what you pay each round
  every: "week" | "month";
  start: string; // the first round's payment day (later rounds repeat on the same day of the month / weekday)
  members: number; // rounds = members, so the pot is amount × members
  turn?: string; // the day you get the pot, if you know it (drawn by lottery otherwise)
  payFrom?: string; // the account you usually pay from
};

export type Wish = {
  id: string;
  name: string;
  price: number;
  currency: Currency;
  priority: "low" | "medium" | "high";
  link?: string;
  image?: string; // uploaded photo (small JPEG data URL) or an older image address
  note?: string;
  goalId?: string;
  status: "want" | "bought" | "completed" | "dropped"; // completed: an experience you had (a trip, a course)
  boughtOn?: string; // the day it was bought or completed
  createdAt: string;
  updatedAt?: string;
  trip?: { journalId: string; destination?: string; startDate?: string; endDate?: string }; // a trip planned in Hikaya
  lf?: Record<string, unknown>; // Lifolio's side of the wish (photos, notes, story). The wishlist is shared with Lifolio: always keep it.
};

export type Bill = {
  id: string;
  name: string;
  amount: number;
  currency: Currency;
  category: string;
  every: "month" | "year" | "once";
  day: number; // day of month for monthly
  date?: string; // first/only date (yearly & once use its month/day)
  accountId?: string;
  paid: Record<string, string>; // period key (YYYY-MM / YYYY / once) -> txn id
  createdAt: string;
};

export type ShopKind = "groceries" | "clothes" | "gift" | "home" | "electronics" | "beauty" | "health" | "school" | "event" | "other";
export const SHOP_KINDS: Record<ShopKind, { label: string; emoji: string; color: string }> = {
  groceries: { label: "Groceries", emoji: "🧺", color: "#6f8f5f" },
  clothes: { label: "Clothes", emoji: "👗", color: "#b5608a" },
  gift: { label: "Gift", emoji: "🎁", color: "#c0573f" },
  home: { label: "Home", emoji: "🏠", color: "#8a7f6f" },
  electronics: { label: "Electronics", emoji: "💻", color: "#3f6b8a" },
  beauty: { label: "Beauty & care", emoji: "💄", color: "#c27a9b" },
  health: { label: "Health", emoji: "💊", color: "#3f8a7d" },
  school: { label: "School & kids", emoji: "🎒", color: "#c79a3a" },
  event: { label: "Event", emoji: "🎉", color: "#7a6aa6" },
  other: { label: "Other", emoji: "🛍️", color: "#a07a52" },
};
export type ShopItem = { id: string; name: string; est?: number; actual?: number; qty?: string; done: boolean };
export type ShopList = {
  id: string; name: string; emoji: string; budget?: number; items: ShopItem[]; createdAt: string;
  kind?: ShopKind; // what it's for
  forWho?: string; // "Me", "Family", a name
  needBy?: string; // YYYY-MM-DD
  note?: string;
};

/** money you owe (a loan, a friend) or money owed to you */
export type Debt = {
  id: string;
  kind: "owe" | "owed"; // owe: I have to pay it back · owed: someone has to pay me
  who: string;
  amount: number; // the original amount
  currency: Currency;
  date: string; // when it started
  due?: string; // when it should be settled
  note?: string;
  closed?: boolean;
  createdAt: string;
};

/** the plan you make for each month (id is YYYY-MM) */
export type MonthPlan = {
  id: string;
  income: { id: string; label: string; amount: number; sourceId?: string }[]; // in the base currency
  saves: { goalId: string; amount: number }[]; // in each goal's currency
  big: { id: string; title: string; amount?: number; date?: string; done: boolean; planId?: string }[];
  note?: string;
  createdAt: string;
  updatedAt: string;
};

export type Settings = { id: "me"; name?: string; base: Currency; rates: Partial<Record<Currency, number>>; seeded?: boolean; weekStart: 0 | 1 };

export type Collections = {
  plans: Plan;
  focus: Focus;
  accounts: Account;
  txns: Txn;
  budgets: Budget;
  goals: Goal;
  wishes: Wish;
  bills: Bill;
  lists: ShopList;
  sources: IncomeSource;
  months: MonthPlan;
  debts: Debt;
  settings: Settings;
};
export type Col = keyof Collections;
export const COLS: Col[] = ["plans", "focus", "accounts", "txns", "budgets", "goals", "wishes", "bills", "lists", "sources", "months", "debts", "settings"];

export const EXPENSE_CATS: Record<string, string> = {
  Food: "🍲", Groceries: "🧺", Transport: "🚕", Rent: "🏠", Utilities: "💡", "Phone & internet": "📶", Shopping: "🛍️", Health: "🩺",
  Family: "👨‍👩‍👧", Giving: "🤲", Education: "🎓", Fun: "🎉", Travel: "✈️", Coffee: "☕", Subscriptions: "🔁", Other: "•",
};
export const INCOME_CATS: Record<string, string> = { Salary: "💼", Freelance: "🧑‍💻", Business: "🏪", Exchange: "💱", Gift: "🎁", Refund: "↩️", Other: "•" };
export const catEmoji = (c: string) => EXPENSE_CATS[c] ?? INCOME_CATS[c] ?? (c === "Savings" || c === "From savings" ? "🫙" : c === "Transfer" ? "⇄" : "•");

export const uid = (p = "") => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const today = () => ymd(new Date());
export const nowIso = () => new Date().toISOString();
