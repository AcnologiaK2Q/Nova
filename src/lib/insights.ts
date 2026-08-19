"use client";

import { addDays, dayKey, isOverdue } from "@/lib/date";
import type { NovaState } from "@/lib/store";
import type { Insight } from "@/lib/types";
import { uid } from "@/lib/utils";

export function computeInsights(state: NovaState): Insight[] {
  const now = new Date();
  const out: Insight[] = [];

  const open = state.tasks.filter((t) => t.status !== "done");

  // free time tomorrow + unfinished tasks
  const tomorrow = addDays(now, 1);
  const busyTomorrow = state.events.filter((e) => dayKey(e.start) === dayKey(tomorrow));
  const sorted = busyTomorrow.map((e) => [new Date(e.start).getTime(), new Date(e.end).getTime()]).sort((a, b) => a[0] - b[0]);
  let freeMin = 0;
  let cursor = new Date(tomorrow).setHours(9, 0, 0, 0);
  for (const [s, en] of sorted) {
    if (s > cursor) freeMin += s - cursor;
    cursor = Math.max(cursor, en);
  }
  const dayEnd = new Date(tomorrow).setHours(21, 0, 0, 0);
  if (dayEnd > cursor) freeMin += dayEnd - cursor;
  const freeHours = Math.round(freeMin / 3_600_000);
  if (freeMin >= 90 * 60_000 && open.length >= 2) {
    out.push({
      id: "free-time-tomorrow",
      icon: "focus",
      title: `${freeHours}h free tomorrow, ${open.length} tasks open`,
      detail: `Tomorrow has about ${freeHours} free hours and you have ${open.length} unfinished tasks. I can place your top priorities into the open slots.`,
      actions: ["plan", "dismiss"],
      createdAt: now.toISOString(),
    });
  }

  // deadlines within 5 days
  const deadlineWindow = addDays(now, 5);
  const soon = open.filter((t) => t.dueAt && new Date(t.dueAt) <= deadlineWindow);
  if (soon.length >= 2) {
    out.push({
      id: "deadlines-soon",
      icon: "calendar",
      title: `${soon.length} deadlines within the next 5 days`,
      detail: soon.slice(0, 4).map((t) => `“${t.title}”`).join(", ") + (soon.length > 4 ? "…" : ""),
      actions: ["plan", "dismiss"],
      createdAt: now.toISOString(),
    });
  }

  // overdue
  const overdue = open.filter((t) => isOverdue(t.dueAt));
  if (overdue.length) {
    out.push({
      id: "overdue",
      icon: "task",
      title: `${overdue.length} task${overdue.length === 1 ? " is" : "s are"} overdue`,
      detail: overdue.slice(0, 3).map((t) => `“${t.title}”`).join(", ") + (overdue.length > 3 ? "…" : ""),
      actions: ["plan", "dismiss"],
      createdAt: now.toISOString(),
    });
  }

  // evening study pattern
  const studyDone = state.tasks.filter((t) => t.status === "done" && /study/i.test(t.title));
  const eveningStudyEvents = state.events.filter((e) => /study/i.test(e.title) && new Date(e.start).getHours() >= 17);
  if (eveningStudyEvents.length >= 3 || studyDone.length >= 2) {
    out.push({
      id: "evening-pattern",
      icon: "success",
      title: "You tend to get study done in the evening",
      detail: "Most of your study sessions land after 5 PM. I can protect evening blocks and keep afternoons flexible.",
      actions: ["optimize", "dismiss"],
      createdAt: now.toISOString(),
    });
  }

  // exam soon but no weekend prep
  const exams = state.events.filter((e) => e.kind === "exam");
  const examSoon = exams.find((e) => new Date(e.start).getTime() - now.getTime() < 14 * 86_400_000);
  if (examSoon) {
    const weekendStudy = state.events.some((e) => {
      const d = new Date(e.start);
      return (d.getDay() === 0 || d.getDay() === 6) && /study/i.test(e.title);
    });
    if (!weekendStudy) {
      out.push({
        id: "exam-weekend-gap",
        icon: "calendar",
        title: `Exam ${examSoon.title} is coming and no weekend prep is booked`,
        detail: `You have an exam on ${new Date(examSoon.start).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })} but no study sessions on the weekend. I can build a plan.`,
        actions: ["plan", "dismiss"],
        createdAt: now.toISOString(),
      });
    }
  }

  // stale notes
  const stale = state.notes.filter((n) => now.getTime() - new Date(n.updatedAt).getTime() > 14 * 86_400_000);
  if (stale.length >= 2) {
    out.push({
      id: "stale-notes",
      icon: "note",
      title: `${stale.length} notes untouched for 2+ weeks`,
      detail: "Memory works best when it's current. Want me to surface or archive these?",
      actions: ["dismiss"],
      createdAt: now.toISOString(),
    });
  }

  return out;
}

export function makeInsightId(): string {
  return uid("ins");
}
