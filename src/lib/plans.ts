import type { Plan } from "../types";
import { D } from "./dates";

export function occursOn(p: Plan, day: string) {
  if (day < p.date || (p.until && day > p.until) || p.skipOn?.includes(day)) return false;
  if (p.repeat === "none") return day === p.date;
  const d = D(day), s = D(p.date);
  switch (p.repeat) {
    case "daily": return true;
    case "weekdays": return d.getDay() !== 0 && d.getDay() !== 6;
    case "weekly": return d.getDay() === s.getDay();
    case "monthly": {
      const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
      return d.getDate() === Math.min(s.getDate(), last);
    }
  }
}
export const isDoneOn = (p: Plan, day: string) => (p.repeat === "none" ? p.done : !!p.doneOn?.includes(day));
export const toggleOn = (p: Plan, day: string): Plan =>
  p.repeat === "none" ? { ...p, done: !p.done } : { ...p, doneOn: isDoneOn(p, day) ? (p.doneOn ?? []).filter((x) => x !== day) : [...(p.doneOn ?? []), day] };

export const plansOn = (plans: Plan[], day: string) =>
  plans.filter((p) => occursOn(p, day)).sort((a, b) => (a.start ?? "99") .localeCompare(b.start ?? "99") || a.title.localeCompare(b.title));
