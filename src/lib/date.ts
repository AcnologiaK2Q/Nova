import { format, isSameDay, isSameWeek, isToday as isTodayFns, startOfDay } from "date-fns";

export const DAY_MS = 86_400_000;

export function dayKey(d: Date | string): string {
  return format(new Date(d), "yyyy-MM-dd");
}

export function addDays(d: Date, n: number): Date {
  return new Date(d.getTime() + n * DAY_MS);
}

export function fmtTime(d: Date | string): string {
  return format(new Date(d), "h:mm a");
}

export function fmtTime24(d: Date | string): string {
  return format(new Date(d), "HH:mm");
}

export function fmtDay(d: Date | string): string {
  return format(new Date(d), "EEE, MMM d");
}

export function fmtDayLong(d: Date | string): string {
  return format(new Date(d), "EEEE, MMMM d");
}

export function fmtDate(d: Date | string): string {
  return format(new Date(d), "MMM d");
}

export function fmtDateFull(d: Date | string): string {
  return format(new Date(d), "MMMM d, yyyy");
}

export function isSameDayAs(d1: Date | string, d2: Date | string): boolean {
  return isSameDay(new Date(d1), new Date(d2));
}

export function isToday(d: Date | string): boolean {
  return isTodayFns(new Date(d));
}

export function isSameWeekAs(d1: Date | string, d2: Date | string): boolean {
  return isSameWeek(new Date(d1), new Date(d2), { weekStartsOn: 1 });
}

export function startOf(d: Date): Date {
  return startOfDay(d);
}

export function minutesOfDay(d: Date | string): number {
  const x = new Date(d);
  return x.getHours() * 60 + x.getMinutes();
}

export function atTime(d: Date, hour: number, minute = 0): Date {
  const x = startOfDay(d);
  x.setHours(hour, minute, 0, 0);
  return x;
}

export function relativeDueLabel(dueAt: string | null, now = new Date()): string {
  if (!dueAt) return "";
  const d = new Date(dueAt);
  const diffDays = Math.floor((startOfDay(d).getTime() - startOfDay(now).getTime()) / DAY_MS);
  if (diffDays === 0) return "today";
  if (diffDays === 1) return "tomorrow";
  if (diffDays === -1) return "yesterday";
  if (diffDays < 0) return `${Math.abs(diffDays)}d overdue`;
  if (diffDays < 7) return `in ${diffDays}d`;
  return format(d, "MMM d");
}

/** is the task/event currently overdue */
export function isOverdue(dueAt: string | null, now = new Date()): boolean {
  if (!dueAt) return false;
  return new Date(dueAt).getTime() < now.getTime();
}
