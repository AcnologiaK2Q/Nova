"use client";

import { z } from "zod";
import { addDays, atTime, dayKey, fmtTime, isOverdue, minutesOfDay } from "@/lib/date";
import { matchScore, normalize, uid } from "@/lib/utils";
import type { NovaState } from "@/lib/store";
import type { ActivityKind, CalendarEvent, EventKind, Task } from "@/lib/types";

export interface ToolResult {
  ok: boolean;
  text: string;
  data?: unknown;
}

export interface ToolContext {
  now: Date;
  getState(): NovaState;
  log(kind: ActivityKind, message: string, detail?: string): void;
}

export interface ToolDef {
  name: string;
  description: string;
  parameters: z.ZodTypeAny;
  run(ctx: ToolContext, args: Record<string, unknown>): ToolResult;
}

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

export function findTaskByQuery(ctx: ToolContext, query: string): Task | null {
  const tasks = ctx.getState().tasks.filter((t) => t.status !== "done");
  let best: Task | null = null;
  let bestScore = 0.55;
  for (const t of tasks) {
    const s = matchScore(query, t.title);
    if (s > bestScore) {
      bestScore = s;
      best = t;
    }
  }
  return best;
}

export function findEventByQuery(ctx: ToolContext, query: string): CalendarEvent | null {
  const events = ctx.getState().events;
  let best: CalendarEvent | null = null;
  let bestScore = 0.5;
  for (const e of events) {
    const s = matchScore(query, e.title);
    if (s > bestScore) {
      bestScore = s;
      best = e;
    }
  }
  return best;
}

function str(v: unknown, fallback = ""): string {
  return typeof v === "string" ? v : fallback;
}

function optStr(v: unknown): string | undefined {
  return typeof v === "string" && v ? v : undefined;
}

const prioritySchema = z.enum(["low", "medium", "high"]);
const statusSchema = z.enum(["todo", "in_progress", "done"]);
const kindSchema = z.enum(["event", "focus", "study", "exam", "gym", "meeting"]);

/* ------------------------------------------------------------------ */
/* tools                                                               */
/* ------------------------------------------------------------------ */

export const TOOLS: ToolDef[] = [
  {
    name: "createTask",
    description:
      "Create a new task. Use for anything the user wants to remember or get done ('remind me to X', 'add a task', 'add X to my tasks').",
    parameters: z.object({
      title: z.string().describe("Task title"),
      description: z.string().optional(),
      priority: prioritySchema.optional(),
      dueAt: z.string().nullable().optional().describe("ISO datetime or null"),
      projectId: z.string().nullable().optional(),
      tags: z.array(z.string()).optional(),
    }),
    run(ctx, args) {
      const task = ctx
        .getState()
        .addTask({
          title: str(args.title),
          description: optStr(args.description),
          priority: args.priority as never,
          dueAt: args.dueAt === null || args.dueAt === undefined ? null : str(args.dueAt),
          projectId: args.projectId === null || args.projectId === undefined ? null : str(args.projectId),
          tags: Array.isArray(args.tags) ? (args.tags as string[]) : [],
        });
      const due = task.dueAt ? ` (due ${fmtTime(task.dueAt)})` : "";
      const project = task.projectId
        ? ` · project ${ctx.getState().projects.find((p) => p.id === task.projectId)?.name ?? ""}`.trim()
        : "";
      ctx.log("task", `Added task “${task.title}”${due}${project}`);
      return { ok: true, text: `Created task “${task.title}”${due}.`, data: task };
    },
  },

  {
    name: "updateTask",
    description: "Update fields of an existing task (title, priority, status, due date, project).",
    parameters: z.object({
      id: z.string(),
      title: z.string().optional(),
      description: z.string().optional(),
      priority: prioritySchema.optional(),
      status: statusSchema.optional(),
      dueAt: z.string().nullable().optional(),
      projectId: z.string().nullable().optional(),
      tags: z.array(z.string()).optional(),
    }),
    run(ctx, args) {
      const s = ctx.getState();
      const task = s.tasks.find((t) => t.id === str(args.id));
      if (!task) return { ok: false, text: "I couldn't find that task." };
      const patch: Record<string, unknown> = {};
      if (args.title !== undefined) patch.title = str(args.title);
      if (args.description !== undefined) patch.description = optStr(args.description);
      if (args.priority !== undefined) patch.priority = args.priority;
      if (args.status !== undefined) patch.status = args.status;
      if (args.dueAt !== undefined) patch.dueAt = args.dueAt === null ? null : str(args.dueAt);
      if (args.projectId !== undefined) patch.projectId = args.projectId === null ? null : str(args.projectId);
      if (args.tags !== undefined) patch.tags = args.tags;
      s.updateTask(task.id, patch as never);
      ctx.log("task", `Updated task “${task.title}”`);
      return { ok: true, text: `Updated “${task.title}”.`, data: { ...task, ...patch } };
    },
  },

  {
    name: "deleteTask",
    description: "Delete a task permanently.",
    parameters: z.object({ id: z.string() }),
    run(ctx, args) {
      const s = ctx.getState();
      const task = s.tasks.find((t) => t.id === str(args.id));
      if (!task) return { ok: false, text: "I couldn't find that task to delete." };
      s.deleteTask(task.id);
      ctx.log("task", `Deleted task “${task.title}”`);
      return { ok: true, text: `Deleted “${task.title}”.` };
    },
  },

  {
    name: "completeTask",
    description: "Mark an existing task as completed.",
    parameters: z.object({ id: z.string() }),
    run(ctx, args) {
      const s = ctx.getState();
      const task = s.tasks.find((t) => t.id === str(args.id));
      if (!task) return { ok: false, text: "I couldn't find that task." };
      if (task.status === "done") return { ok: true, text: `“${task.title}” was already completed.` };
      s.completeTask(task.id);
      ctx.log("task", `Completed task “${task.title}” ✓`);
      return { ok: true, text: `Completed “${task.title}”.` };
    },
  },

  {
    name: "clearCompletedTasks",
    description: "Remove all completed tasks.",
    parameters: z.object({}),
    run(ctx) {
      const n = ctx.getState().clearCompletedTasks();
      ctx.log("task", n > 0 ? `Cleared ${n} completed task${n === 1 ? "" : "s"}` : "No completed tasks to clear");
      return {
        ok: true,
        text: n > 0 ? `Cleared ${n} completed task${n === 1 ? "" : "s"}.` : "There were no completed tasks to clear.",
        data: { cleared: n },
      };
    },
  },

  {
    name: "getTasks",
    description: "List tasks, optionally filtered by status/project or searched by title.",
    parameters: z.object({
      status: statusSchema.optional(),
      projectId: z.string().optional(),
      query: z.string().optional(),
      limit: z.number().optional(),
    }),
    run(ctx, args) {
      const s = ctx.getState();
      let tasks = [...s.tasks];
      if (args.status) tasks = tasks.filter((t) => t.status === args.status);
      if (args.projectId) tasks = tasks.filter((t) => t.projectId === args.projectId);
      if (args.query) {
        const q = normalize(str(args.query));
        tasks = tasks
          .map((t) => ({ t, s: matchScore(q, t.title) }))
          .filter((x) => x.s > 0.3)
          .sort((a, b) => b.s - a.s)
          .map((x) => x.t);
      }
      const sortRank = { high: 0, medium: 1, low: 2 } as const;
      tasks.sort((a, b) => {
        const d = (a.dueAt ? new Date(a.dueAt).getTime() : Infinity) - (b.dueAt ? new Date(b.dueAt).getTime() : Infinity);
        if (a.status === "done" && b.status !== "done") return 1;
        if (b.status === "done" && a.status !== "done") return -1;
        return sortRank[a.priority] - sortRank[b.priority] || d;
      });
      const limit = typeof args.limit === "number" ? args.limit : 20;
      const out = tasks.slice(0, limit);
      const open = out.filter((t) => t.status !== "done").length;
      return {
        ok: true,
        text:
          out.length === 0
            ? "No tasks found."
            : `Found ${out.length} task${out.length === 1 ? "" : "s"} (${open} open).`,
        data: out,
      };
    },
  },

  {
    name: "createEvent",
    description:
      "Create a calendar event with a start and optional end time. Use for 'schedule X at <time>', 'add a study session', exams, gym, meetings.",
    parameters: z.object({
      title: z.string(),
      start: z.string().describe("ISO datetime"),
      end: z.string().optional().describe("ISO datetime; defaults to start + durationMin"),
      durationMin: z.number().optional(),
      kind: kindSchema.optional(),
      description: z.string().optional(),
      projectId: z.string().nullable().optional(),
      tags: z.array(z.string()).optional(),
    }),
    run(ctx, args) {
      const s = ctx.getState();
      const start = new Date(str(args.start));
      if (Number.isNaN(start.getTime())) return { ok: false, text: "I couldn't parse that time." };
      const durationMin = typeof args.durationMin === "number" ? args.durationMin : 60;
      const end = args.end ? new Date(str(args.end)) : new Date(start.getTime() + durationMin * 60_000);
      const ev = s.addEvent({
        title: str(args.title),
        start: start.toISOString(),
        end: end.toISOString(),
        description: optStr(args.description),
        projectId: args.projectId === null || args.projectId === undefined ? null : str(args.projectId),
        tags: Array.isArray(args.tags) ? (args.tags as string[]) : [],
        kind: (args.kind as EventKind) ?? "event",
      });
      ctx.log("calendar", `Added “${ev.title}” ${fmtTime(ev.start)} to ${fmtTime(ev.end)}`);
      return {
        ok: true,
        text: `Scheduled “${ev.title}” for ${fmtTime(ev.start)} (${Math.round((end.getTime() - start.getTime()) / 60_000)} min).`,
        data: ev,
      };
    },
  },

  {
    name: "updateEvent",
    description: "Update fields of an existing calendar event.",
    parameters: z.object({
      id: z.string(),
      title: z.string().optional(),
      start: z.string().optional(),
      end: z.string().optional(),
      description: z.string().optional(),
      kind: kindSchema.optional(),
    }),
    run(ctx, args) {
      const s = ctx.getState();
      const ev = s.events.find((e) => e.id === str(args.id));
      if (!ev) return { ok: false, text: "I couldn't find that event." };
      const patch: Record<string, unknown> = {};
      if (args.title !== undefined) patch.title = str(args.title);
      if (args.start !== undefined) patch.start = str(args.start);
      if (args.end !== undefined) patch.end = str(args.end);
      if (args.description !== undefined) patch.description = optStr(args.description);
      if (args.kind !== undefined) patch.kind = args.kind;
      s.updateEvent(ev.id, patch as never);
      ctx.log("calendar", `Updated event “${ev.title}”`);
      return { ok: true, text: `Updated “${ev.title}”.`, data: { ...ev, ...patch } };
    },
  },

  {
    name: "deleteEvent",
    description: "Delete a calendar event.",
    parameters: z.object({ id: z.string() }),
    run(ctx, args) {
      const s = ctx.getState();
      const ev = s.events.find((e) => e.id === str(args.id));
      if (!ev) return { ok: false, text: "I couldn't find that event." };
      s.deleteEvent(ev.id);
      ctx.log("calendar", `Deleted event “${ev.title}”`);
      return { ok: true, text: `Deleted “${ev.title}”.` };
    },
  },

  {
    name: "moveEvent",
    description: "Move/reschedule an existing event to a new start time (optionally new end).",
    parameters: z.object({
      id: z.string(),
      start: z.string(),
      end: z.string().optional(),
    }),
    run(ctx, args) {
      const s = ctx.getState();
      const ev = s.events.find((e) => e.id === str(args.id));
      if (!ev) return { ok: false, text: "I couldn't find that event to move." };
      const start = new Date(str(args.start));
      if (Number.isNaN(start.getTime())) return { ok: false, text: "I couldn't parse that time." };
      const duration = new Date(ev.end).getTime() - new Date(ev.start).getTime();
      const end = args.end ? new Date(str(args.end)) : new Date(start.getTime() + duration);
      s.moveEvent(ev.id, start.toISOString(), end.toISOString());
      ctx.log("calendar", `Rescheduled “${ev.title}” to ${fmtTime(start)}`);
      return { ok: true, text: `Moved “${ev.title}” to ${fmtTime(start)}.` };
    },
  },

  {
    name: "getTodaySchedule",
    description: "Get today's schedule (events in chronological order).",
    parameters: z.object({}),
    run(ctx) {
      const s = ctx.getState();
      const key = dayKey(ctx.now);
      const events = s.events
        .filter((e) => dayKey(e.start) === key)
        .sort((a, b) => a.start.localeCompare(b.start));
      const dueToday = s.tasks
        .filter((t) => t.status !== "done" && t.dueAt && dayKey(t.dueAt) === key)
        .sort((a, b) => (a.dueAt ?? "").localeCompare(b.dueAt ?? ""));
      return { ok: true, text: `Today has ${events.length} event${events.length === 1 ? "" : "s"} and ${dueToday.length} task${dueToday.length === 1 ? "" : "s"} due.`, data: { events, dueToday } };
    },
  },

  {
    name: "getUpcomingEvents",
    description: "Get upcoming events over the next N days.",
    parameters: z.object({ days: z.number().optional() }),
    run(ctx, args) {
      const s = ctx.getState();
      const days = typeof args.days === "number" ? args.days : 7;
      const end = addDays(ctx.now, days).getTime();
      const events = s.events
        .filter((e) => {
          const t = new Date(e.start).getTime();
          return t >= ctx.now.getTime() - 60_000 && t <= end;
        })
        .sort((a, b) => a.start.localeCompare(b.start));
      return { ok: true, text: `${events.length} upcoming event${events.length === 1 ? "" : "s"} in the next ${days} days.`, data: events };
    },
  },

  {
    name: "findFreeTime",
    description:
      "Find the next free time slot of a given duration on a date (or across several days). Returns an ISO start time or null if none is free.",
    parameters: z.object({
      date: z.string().optional().describe("Day to search (yyyy-MM-dd); defaults to today"),
      days: z.number().optional().describe("How many days to search from date"),
      durationMin: z.number().describe("Required free minutes"),
      startHour: z.number().optional(),
      endHour: z.number().optional(),
      excludeEventIds: z.array(z.string()).optional(),
    }),
    run(ctx, args) {
      const s = ctx.getState();
      const durationMin = typeof args.durationMin === "number" ? args.durationMin : 60;
      const days = typeof args.days === "number" ? Math.max(1, args.days) : 1;
      const startHour = typeof args.startHour === "number" ? args.startHour : 9;
      const endHour = typeof args.endHour === "number" ? args.endHour : 21;
      const exclude = new Set(
        Array.isArray(args.excludeEventIds) ? (args.excludeEventIds as string[]) : [],
      );
      let day: Date;
      if (args.date) {
        day = new Date(str(args.date));
        if (Number.isNaN(day.getTime())) day = ctx.now;
      } else {
        day = ctx.now;
      }

      for (let i = 0; i < days; i++) {
        const d = addDays(day, i);
        const key = dayKey(d);
        const busy = s.events
          .filter((e) => !exclude.has(e.id) && dayKey(e.start) === key)
          .map((e) => [new Date(e.start).getTime(), new Date(e.end).getTime()] as const)
          .sort((a, b) => a[0] - b[0]);
        const dayStart = atTime(d, startHour).getTime();
        const dayEnd = atTime(d, endHour).getTime();
        const nowMs = ctx.now.getTime();
        let cursor = dayStart;
        for (const [bs, be] of busy) {
          if (be <= cursor || bs >= dayEnd) continue;
          if (bs > cursor && bs - cursor >= durationMin * 60_000) {
            const start = new Date(Math.max(cursor, nowMs));
            if (bs - start.getTime() >= durationMin * 60_000) {
              return { ok: true, text: `Found ${durationMin} free minutes on ${fmtTime(start)}.`, data: { start: start.toISOString(), end: new Date(start.getTime() + durationMin * 60_000).toISOString() } };
            }
          }
          cursor = Math.max(cursor, be);
        }
        if (dayEnd - Math.max(cursor, nowMs) >= durationMin * 60_000) {
          const start = new Date(Math.max(cursor, nowMs));
          return { ok: true, text: `Found ${durationMin} free minutes on ${fmtTime(start)}.`, data: { start: start.toISOString(), end: new Date(start.getTime() + durationMin * 60_000).toISOString() } };
        }
      }
      return { ok: false, text: `No contiguous ${durationMin}-minute free slot found in that window.` };
    },
  },

  {
    name: "createProject",
    description: "Create a new project.",
    parameters: z.object({
      name: z.string(),
      color: z.string().optional(),
      description: z.string().optional(),
    }),
    run(ctx, args) {
      const p = ctx.getState().addProject({
        name: str(args.name),
        color: optStr(args.color),
        description: optStr(args.description),
      });
      ctx.log("project", `Created project “${p.name}”`);
      return { ok: true, text: `Created project “${p.name}”.`, data: p };
    },
  },

  {
    name: "addTaskToProject",
    description: "Add a task (by title or existing id) to a project.",
    parameters: z.object({
      projectId: z.string(),
      title: z.string().optional().describe("New task title to create and assign"),
      taskIds: z.array(z.string()).optional(),
    }),
    run(ctx, args) {
      const s = ctx.getState();
      const project = s.projects.find((p) => p.id === str(args.projectId));
      if (!project) return { ok: false, text: "I couldn't find that project." };
      const created: Task[] = [];
      if (args.title) {
        const t = s.addTask({ title: str(args.title), projectId: project.id });
        created.push(t);
      }
      if (Array.isArray(args.taskIds)) {
        for (const id of args.taskIds) s.updateTask(id, { projectId: project.id });
      }
      const n = created.length;
      ctx.log("project", `Added ${n} task${n === 1 ? "" : "s"} to “${project.name}”`);
      return { ok: true, text: created.length ? `Added “${created[0].title}” to “${project.name}”.` : `Added tasks to “${project.name}”.`, data: { project, created } };
    },
  },

  {
    name: "createNote",
    description: "Create a note (for 'note down', 'remember that', 'write a note').",
    parameters: z.object({
      title: z.string(),
      content: z.string().optional(),
      tags: z.array(z.string()).optional(),
    }),
    run(ctx, args) {
      const n = ctx.getState().addNote({
        title: str(args.title),
        content: optStr(args.content),
        tags: Array.isArray(args.tags) ? (args.tags as string[]) : [],
      });
      ctx.log("note", `Saved note “${n.title}”`);
      return { ok: true, text: `Saved note “${n.title}”.`, data: n };
    },
  },

  {
    name: "searchNotes",
    description: "Search notes by query text.",
    parameters: z.object({ query: z.string() }),
    run(ctx, args) {
      const q = normalize(str(args.query));
      const notes = ctx
        .getState()
        .notes.filter((n) => {
          const hay = normalize(`${n.title} ${n.content} ${n.tags.join(" ")}`);
          return hay.includes(q) || q.split(" ").filter((w) => w.length > 2).every((w) => hay.includes(w));
        })
        .slice(0, 8);
      if (!notes.length) return { ok: false, text: `No notes matched “${str(args.query)}”.` };
      return {
        ok: true,
        text: `Found ${notes.length} note${notes.length === 1 ? "" : "s"}: ${notes.map((n) => `“${n.title}”`).join(", ")}.`,
        data: notes,
      };
    },
  },

  {
    name: "getFocusRecommendation",
    description: "Recommend what to focus on right now (highest-priority unfinished task).",
    parameters: z.object({}),
    run(ctx) {
      const s = ctx.getState();
      const open = s.tasks
        .filter((t) => t.status !== "done")
        .sort((a, b) => {
          const pr = { high: 0, medium: 1, low: 2 } as const;
          return pr[a.priority] - pr[b.priority] || (a.dueAt ?? "9999").localeCompare(b.dueAt ?? "9999");
        });
      const next = open[0];
      if (!next) return { ok: true, text: "No open tasks, you're all clear. Time for a break or a new goal." };
      const overdue = open.filter((t) => isOverdue(t.dueAt));
      return {
        ok: true,
        text: `Focus on “${next.title}”${next.dueAt ? ` (due ${fmtTime(next.dueAt)})` : ""}.`,
        data: { top: next, openCount: open.length, overdueCount: overdue.length },
      };
    },
  },

  {
    name: "generateDailyPlan",
    description: "Generate a plan for a day: merge events with free blocks and propose focus slots for top tasks.",
    parameters: z.object({ date: z.string().optional() }),
    run(ctx, args) {
      const s = ctx.getState();
      const day = args.date ? new Date(str(args.date)) : ctx.now;
      const key = dayKey(day);
      const events = s.events
        .filter((e) => dayKey(e.start) === key)
        .sort((a, b) => a.start.localeCompare(b.start));
      const open = s.tasks
        .filter((t) => t.status !== "done")
        .sort((a, b) => {
          const pr = { high: 0, medium: 1, low: 2 } as const;
          return pr[a.priority] - pr[b.priority] || (a.dueAt ?? "9999").localeCompare(b.dueAt ?? "9999");
        })
        .slice(0, 3);

      // find free blocks of >= 60 min
      const startHour = 9;
      const endHour = 21;
      const busy = events.map((e) => [new Date(e.start).getTime(), new Date(e.end).getTime()] as const).sort((a, b) => a[0] - b[0]);
      const dayStart = atTime(day, startHour).getTime();
      const dayEnd = atTime(day, endHour).getTime();
      const free: Array<{ start: Date; end: Date }> = [];
      let cursor = dayStart;
      for (const [bs, be] of busy) {
        if (bs > cursor && bs - cursor >= 45 * 60_000) free.push({ start: new Date(cursor), end: new Date(bs) });
        cursor = Math.max(cursor, be);
      }
      if (dayEnd - cursor >= 45 * 60_000) free.push({ start: new Date(cursor), end: new Date(dayEnd) });

      const suggestions = free.slice(0, open.length).map((f, i) => {
        const task = open[i];
        return { start: f.start, end: new Date(f.start.getTime() + Math.min(90 * 60_000, f.end.getTime() - f.start.getTime())), task };
      });

      const lines: string[] = [];
      if (events.length) lines.push(events.map((e) => `${fmtTime(e.start)} ${e.title}`).join(" · "));
      if (suggestions.length) {
        lines.push(`Free slots found: ${suggestions.map((x) => fmtTime(x.start)).join(", ")}`);
      } else {
        lines.push("No substantial free blocks today.");
      }
      return {
        ok: true,
        text: lines.join(" · "),
        data: { events, suggestions, free },
      };
    },
  },

  {
    name: "generateStudyPlan",
    description:
      "Generate a study plan before an exam: create the exam event and N study sessions on preceding evenings.",
    parameters: z.object({
      subject: z.string().optional(),
      examDate: z.string().optional().describe("ISO date of the exam"),
      sessions: z.number().optional().describe("Number of study sessions to schedule"),
    }),
    run(ctx, args) {
      const s = ctx.getState();
      const subject = str(args.subject, "exam");
      const sessions = typeof args.sessions === "number" ? Math.min(6, Math.max(1, args.sessions)) : 4;
      const examDate = args.examDate ? new Date(str(args.examDate)) : addDays(ctx.now, 6);
      if (Number.isNaN(examDate.getTime())) return { ok: false, text: "I couldn't parse the exam date." };

      // ensure exam event (unless one exists already that day)
      const existingExam = s.events.find(
        (e) => e.kind === "exam" && dayKey(e.start) === dayKey(examDate),
      );
      if (!existingExam) {
        s.addEvent({
          title: `${subject.charAt(0).toUpperCase() + subject.slice(1)} exam`,
          start: atTime(examDate, 9).toISOString(),
          end: atTime(examDate, 10).toISOString(),
          kind: "exam",
          tags: ["exam"],
        });
        ctx.log("calendar", `Added exam “${subject}” on ${fmtTime(examDate)}`);
      }

      // schedule sessions on preceding weekdays at 17:00 (or next free evening slot)
      const created: CalendarEvent[] = [];
      let day = addDays(examDate, -1);
      while (created.length < sessions && day.getTime() >= ctx.now.getTime() - 60_000) {
        const dow = day.getDay();
        if (dow !== 0 && dow !== 6) {
          const want = atTime(day, 17).getTime();
          // find free 60-min slot that day in the evening (17:00 to 21:00)
          const slot = freeSlotOn(ctx, day, 60, 17, 21);
          if (slot) {
            const ev = s.addEvent({
              title: `Study: ${subject.charAt(0).toUpperCase() + subject.slice(1)}`,
              start: slot.start.toISOString(),
              end: slot.end.toISOString(),
              kind: "study",
              tags: ["study", "exam-prep"],
            });
            created.push(ev);
            ctx.log("calendar", `Scheduled study session ${fmtTime(slot.start)}`);
          }
        }
        day = addDays(day, -1);
      }
      if (!created.length) {
        return { ok: false, text: "I couldn't find free evenings to schedule study sessions." };
      }
      const examEvent = existingExam ?? s.events.find((e) => e.kind === "exam" && dayKey(e.start) === dayKey(examDate));
      const examStart = examEvent ? new Date(examEvent.start) : atTime(examDate, 9);
      return {
        ok: true,
        text: `Study plan ready: ${sessions} sessions before the ${subject} exam on ${fmtTime(examStart)}. First: ${fmtTime(created[created.length - 1].start)}.`,
        data: { exam: examEvent, sessions: created },
      };
    },
  },
];

function freeSlotOn(ctx: ToolContext, day: Date, durationMin: number, startHour: number, endHour: number): { start: Date; end: Date } | null {
  const s = ctx.getState();
  const key = dayKey(day);
  const busy = s.events
    .filter((e) => dayKey(e.start) === key)
    .map((e) => [new Date(e.start).getTime(), new Date(e.end).getTime()] as const)
    .sort((a, b) => a[0] - b[0]);
  const dayStart = atTime(day, startHour).getTime();
  const dayEnd = atTime(day, endHour).getTime();
  const nowMs = ctx.now.getTime();
  let cursor = dayStart;
  for (const [bs, be] of busy) {
    if (be <= cursor || bs >= dayEnd) continue;
    if (bs > cursor && bs - Math.max(cursor, nowMs) >= durationMin * 60_000) {
      return { start: new Date(Math.max(cursor, nowMs)), end: new Date(Math.max(cursor, nowMs) + durationMin * 60_000) };
    }
    cursor = Math.max(cursor, be);
  }
  if (dayEnd - Math.max(cursor, nowMs) >= durationMin * 60_000) {
    return { start: new Date(Math.max(cursor, nowMs)), end: new Date(Math.max(cursor, nowMs) + durationMin * 60_000) };
  }
  return null;
}

export function getTool(name: string): ToolDef | undefined {
  return TOOLS.find((t) => t.name === name);
}

export function toolMap(): Record<string, ToolDef> {
  return Object.fromEntries(TOOLS.map((t) => [t.name, t]));
}

export { minutesOfDay, uid };
