import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function uid(prefix = "id"): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** similarity of a query against a title for fuzzy task matching */
export function matchScore(query: string, title: string): number {
  const q = normalize(query);
  const t = normalize(title);
  if (!q) return 0;
  if (t === q) return 1;
  if (t.includes(q)) return 0.9;
  if (q.includes(t)) return 0.8;
  const qWords = q.split(" ").filter((w) => w.length > 2);
  if (!qWords.length) return 0;
  const hit = qWords.filter((w) => t.includes(w)).length;
  return (hit / qWords.length) * 0.7;
}

export function relativeTime(iso: string, now = new Date()): string {
  const d = new Date(iso).getTime();
  const diff = Math.max(0, now.getTime() - d);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return "yesterday";
  return `${days}d ago`;
}

export function timeAgoShort(iso: string, now = new Date()): string {
  return relativeTime(iso, now);
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

/** platform-aware shortcut key: ⌘ on macOS, Ctrl on Windows/Linux */
export function isMac(): boolean {
  return (
    typeof navigator !== "undefined" &&
    /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent || "")
  );
}

export function modKey(): string {
  return isMac() ? "⌘" : "Ctrl";
}
