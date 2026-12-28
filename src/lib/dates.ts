import { ymd } from "../types";

export const D = (s: string) => new Date(s + "T12:00:00");
export const addDays = (s: string, n: number) => { const d = D(s); d.setDate(d.getDate() + n); return ymd(d); };
export const addMonths = (ym: string, n: number) => { const [y, m] = ym.split("-").map(Number); const d = new Date(y, m - 1 + n, 1, 12); return ymd(d).slice(0, 7); };
export const monthKey = (s: string) => s.slice(0, 7);
export const startOfWeek = (s: string, weekStart: 0 | 1 = 1) => { const d = D(s); const diff = (d.getDay() - weekStart + 7) % 7; d.setDate(d.getDate() - diff); return ymd(d); };
export const weekDays = (s: string, weekStart: 0 | 1 = 1) => { const a = startOfWeek(s, weekStart); return Array.from({ length: 7 }, (_, i) => addDays(a, i)); };
/** ISO week key like 2026-W52 (used for weekly focus) */
export function weekKey(s: string) {
  const d = D(s); const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return `${t.getUTCFullYear()}-W${String(Math.ceil(((+t - +y0) / 864e5 + 1) / 7)).padStart(2, "0")}`;
}
/** 6 rows x 7 days covering the month */
export function monthGrid(ym: string, weekStart: 0 | 1 = 1) {
  const first = `${ym}-01`;
  const start = startOfWeek(first, weekStart);
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}
export const daysInMonth = (ym: string) => { const [y, m] = ym.split("-").map(Number); return new Date(y, m, 0).getDate(); };
export const fmtDay = (s: string, o: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" }) => D(s).toLocaleDateString(undefined, o);
export const fmtMonth = (ym: string) => D(ym + "-01").toLocaleDateString(undefined, { month: "long", year: "numeric" });
export const fmtTime = (t?: string) => (t ? new Date(`2000-01-01T${t}`).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) : "");
export const dayName = (s: string, style: "short" | "narrow" | "long" = "short") => D(s).toLocaleDateString(undefined, { weekday: style });
export const diffDays = (a: string, b: string) => Math.round((+D(b) - +D(a)) / 864e5);
export function relDay(s: string, t: string) {
  const n = diffDays(t, s);
  if (n === 0) return "Today"; if (n === 1) return "Tomorrow"; if (n === -1) return "Yesterday";
  if (n > 1 && n < 7) return dayName(s, "long");
  return fmtDay(s, { weekday: "short", day: "numeric", month: "short" });
}
