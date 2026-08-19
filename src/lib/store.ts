"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  addDays,
  atTime,
  dayKey,
} from "@/lib/date";
import {
  uid,
} from "@/lib/utils";
import type {
  ActivityEntry,
  ActivityKind,
  AiProviderId,
  AppSettings,
  CalendarEvent,
  EventKind,
  Note,
  Priority,
  Project,
  SessionTurn,
  Task,
  TaskStatus,
} from "@/lib/types";

export interface NovaState {
  tasks: Task[];
  events: CalendarEvent[];
  projects: Project[];
  notes: Note[];
  activity: ActivityEntry[];
  sessions: SessionTurn[];
  dismissedInsights: string[];
  settings: AppSettings;

  // tasks
  addTask(input: {
    title: string;
    description?: string;
    priority?: Priority;
    status?: TaskStatus;
    dueAt?: string | null;
    projectId?: string | null;
    tags?: string[];
  }): Task;
  updateTask(id: string, patch: Partial<Task>): void;
  deleteTask(id: string): void;
  completeTask(id: string, completed?: boolean): void;
  clearCompletedTasks(): number;

  // events
  addEvent(input: {
    title: string;
    start: string;
    end: string;
    description?: string;
    projectId?: string | null;
    tags?: string[];
    kind?: EventKind;
  }): CalendarEvent;
  updateEvent(id: string, patch: Partial<CalendarEvent>): void;
  deleteEvent(id: string): void;
  moveEvent(id: string, start: string, end?: string): void;

  // projects
  addProject(input: { name: string; color?: string; description?: string }): Project;
  updateProject(id: string, patch: Partial<Project>): void;
  deleteProject(id: string): void;

  // notes
  addNote(input: { title: string; content?: string; tags?: string[] }): Note;
  updateNote(id: string, patch: Partial<Note>): void;
  deleteNote(id: string): void;

  // activity + sessions + insights
  pushActivity(kind: ActivityKind, message: string, detail?: string): void;
  addSession(turn: Omit<SessionTurn, "id" | "at"> & { at?: string }): void;
  clearSessions(): void;
  dismissInsight(id: string): void;
  restoreInsight(id: string): void;

  // settings / data
  setSettings(patch: Partial<AppSettings>): void;
  setSidebarCollapsed(v: boolean): void;
  resetDemo(): void;
  clearAll(): void;
}

const PROJECT_COLORS = ["#22d3ee", "#a78bfa", "#2dd4bf", "#fbbf24", "#fb7185", "#38bdf8"];

function makeSeed(): Pick<
  NovaState,
  "tasks" | "events" | "projects" | "notes" | "activity" | "sessions" | "dismissedInsights"
> {
  const now = new Date();
  const t = (d: Date, h: number, m = 0) => atTime(d, h, m);

  const projects: Project[] = [
    { id: "p_uni", name: "University", color: "#a78bfa", description: "Courses, exams and study sessions.", createdAt: addDays(now, -40).toISOString() },
    { id: "p_water", name: "Waterloo Application", color: "#22d3ee", description: "Documents and deadlines for the Waterloo application.", createdAt: addDays(now, -21).toISOString() },
    { id: "p_personal", name: "Personal", color: "#2dd4bf", description: "Life admin, errands and habits.", createdAt: addDays(now, -30).toISOString() },
    { id: "p_career", name: "Career Prep", color: "#fbbf24", description: "Resume, portfolio and interview practice.", createdAt: addDays(now, -12).toISOString() },
  ];

  const tasks: Task[] = [
    { id: "t1", title: "Submit Waterloo documents", description: "Transcripts + supplemental form", priority: "high", status: "todo", dueAt: t(addDays(now, 3), 17).toISOString(), projectId: "p_water", tags: ["application", "deadline"], createdAt: addDays(now, -4).toISOString(), completedAt: null },
    { id: "t2", title: "Finish calculus problem set 4", description: "Integration by parts", priority: "high", status: "in_progress", dueAt: t(now, 23).toISOString(), projectId: "p_uni", tags: ["calculus"], createdAt: addDays(now, -1).toISOString(), completedAt: null },
    { id: "t3", title: "Review chemistry notes on thermodynamics", priority: "medium", status: "todo", dueAt: t(addDays(now, 1), 17).toISOString(), projectId: "p_uni", tags: ["chemistry"], createdAt: addDays(now, -2).toISOString(), completedAt: null },
    { id: "t4", title: "Draft personal statement outline", priority: "medium", status: "todo", dueAt: t(addDays(now, 5), 17).toISOString(), projectId: "p_career", tags: [], createdAt: addDays(now, -3).toISOString(), completedAt: null },
    { id: "t5", title: "Book gym session", priority: "low", status: "todo", dueAt: t(addDays(now, 2), 20).toISOString(), projectId: "p_personal", tags: ["health"], createdAt: addDays(now, -5).toISOString(), completedAt: null },
    { id: "t6", title: "Email professor about office hours", priority: "low", status: "done", dueAt: t(addDays(now, -1), 12).toISOString(), projectId: "p_uni", tags: [], createdAt: addDays(now, -6).toISOString(), completedAt: addDays(now, -1).toISOString() },
    { id: "t7", title: "Update resume with summer project", priority: "medium", status: "done", dueAt: t(addDays(now, -2), 17).toISOString(), projectId: "p_career", tags: ["resume"], createdAt: addDays(now, -8).toISOString(), completedAt: addDays(now, -2).toISOString() },
    { id: "t8", title: "Pay internet bill", priority: "high", status: "done", dueAt: t(addDays(now, -3), 20).toISOString(), projectId: "p_personal", tags: [], createdAt: addDays(now, -10).toISOString(), completedAt: addDays(now, -3).toISOString() },
    { id: "t9", title: "Read chapter 5 of organic chemistry", priority: "medium", status: "todo", dueAt: t(addDays(now, 4), 17).toISOString(), projectId: "p_uni", tags: ["chemistry", "reading"], createdAt: addDays(now, -1).toISOString(), completedAt: null },
  ];

  const events: CalendarEvent[] = [
    { id: "e1", title: "Calculus lecture", start: t(now, 9, 0).toISOString(), end: t(now, 10, 30).toISOString(), projectId: "p_uni", tags: ["class"], kind: "event" },
    { id: "e2", title: "University work block", start: t(now, 11, 30).toISOString(), end: t(now, 13, 0).toISOString(), projectId: "p_uni", tags: ["focus"], kind: "focus" },
    { id: "e3", title: "Gym", start: t(now, 16, 0).toISOString(), end: t(now, 17, 0).toISOString(), projectId: "p_personal", tags: ["health"], kind: "gym" },
    { id: "e4", title: "Chemistry study session", start: t(addDays(now, 1), 16, 0).toISOString(), end: t(addDays(now, 1), 17, 30).toISOString(), projectId: "p_uni", tags: ["study"], kind: "study" },
    { id: "e5", title: "Calculus study session", start: t(addDays(now, 2), 16, 0).toISOString(), end: t(addDays(now, 2), 17, 0).toISOString(), projectId: "p_uni", tags: ["study"], kind: "study" },
    { id: "e6", title: "Design review for the command center", start: t(addDays(now, 1), 11, 0).toISOString(), end: t(addDays(now, 1), 12, 0).toISOString(), tags: ["work"], kind: "meeting" },
    { id: "e7", title: "Chemistry lab", start: t(addDays(now, 3), 14, 0).toISOString(), end: t(addDays(now, 3), 16, 0).toISOString(), projectId: "p_uni", tags: ["class"], kind: "event" },
  ];

  const notes: Note[] = [
    { id: "n1", title: "Thermodynamics cheat sheet", content: "First law: ΔU = Q − W. Entropy increases in isolated systems. Carnot efficiency = 1 − Tc/Th.", tags: ["chemistry", "exam-prep"], createdAt: addDays(now, -4).toISOString(), updatedAt: addDays(now, -2).toISOString() },
    { id: "n2", title: "Waterloo application checklist", content: "1) Transcripts 2) Supplemental form 3) Personal statement 4) Teacher references.", tags: ["application"], createdAt: addDays(now, -6).toISOString(), updatedAt: addDays(now, -6).toISOString() },
    { id: "n3", title: "Interview question bank", content: "Tell me about yourself · Why this role? · Describe a challenge you overcame · Where do you see yourself in 5 years?", tags: ["career"], createdAt: addDays(now, -2).toISOString(), updatedAt: addDays(now, -1).toISOString() },
  ];

  const activity: ActivityEntry[] = [
    { id: uid("a"), kind: "task", message: "Completed “Update resume with summer project”", at: addDays(now, -2).toISOString() },
    { id: uid("a"), kind: "calendar", message: "Added “Chemistry study session” for tomorrow 4:00 PM", at: addDays(now, -1).toISOString() },
    { id: uid("a"), kind: "note", message: "Updated “Thermodynamics cheat sheet”", at: addDays(now, -2).toISOString() },
    { id: uid("a"), kind: "system", message: "Nova core initialized · 4 projects indexed", at: addDays(now, -3).toISOString() },
  ];

  return {
    tasks,
    events,
    projects,
    notes,
    activity,
    sessions: [],
    dismissedInsights: [],
  };
}

const defaultSettings: AppSettings = {
  ai: { provider: "local", model: "", apiKey: "", baseURL: "" },
  stt: { apiKey: "", baseURL: "https://api.openai.com/v1", model: "whisper-1", engine: "auto" },
  sidebarCollapsed: false,
  voiceEnabled: true,
  voiceReply: true,
};

const PROV_ORDER: AiProviderId[] = ["local", "anthropic", "deepseek", "openai", "openrouter", "ollama"];

export const useNova = create<NovaState>()(
  persist(
    (set, get) => ({
      ...makeSeed(),
      settings: defaultSettings,

      addTask: (input) => {
        const task: Task = {
          id: uid("t"),
          title: input.title,
          description: input.description,
          priority: input.priority ?? "medium",
          status: input.status ?? "todo",
          dueAt: input.dueAt ?? null,
          projectId: input.projectId ?? null,
          tags: input.tags ?? [],
          createdAt: new Date().toISOString(),
          completedAt: null,
        };
        set((s) => ({ tasks: [task, ...s.tasks] }));
        return task;
      },
      updateTask: (id, patch) =>
        set((s) => ({
          tasks: s.tasks.map((t) =>
            t.id === id ? { ...t, ...patch, completedAt: patch.status === "done" ? t.completedAt ?? new Date().toISOString() : patch.status === "todo" ? null : t.completedAt } : t,
          ),
        })),
      deleteTask: (id) => set((s) => ({ tasks: s.tasks.filter((t) => t.id !== id) })),
      completeTask: (id, completed = true) =>
        set((s) => ({
          tasks: s.tasks.map((t) =>
            t.id === id
              ? { ...t, status: completed ? "done" : "todo", completedAt: completed ? new Date().toISOString() : null }
              : t,
          ),
        })),
      clearCompletedTasks: () => {
        const done = get().tasks.filter((t) => t.status === "done");
        set((s) => ({ tasks: s.tasks.filter((t) => t.status !== "done") }));
        return done.length;
      },

      addEvent: (input) => {
        const ev: CalendarEvent = {
          id: uid("e"),
          title: input.title,
          start: input.start,
          end: input.end,
          description: input.description,
          projectId: input.projectId ?? null,
          tags: input.tags ?? [],
          kind: input.kind ?? "event",
        };
        set((s) => ({ events: [...s.events, ev].sort((a, b) => a.start.localeCompare(b.start)) }));
        return ev;
      },
      updateEvent: (id, patch) =>
        set((s) => ({
          events: s.events.map((e) => (e.id === id ? { ...e, ...patch } : e)),
        })),
      deleteEvent: (id) => set((s) => ({ events: s.events.filter((e) => e.id !== id) })),
      moveEvent: (id, start, end) =>
        set((s) => ({
          events: s.events.map((e) => (e.id === id ? { ...e, start, end: end ?? e.end } : e)),
        })),

      addProject: (input) => {
        const p: Project = {
          id: uid("p"),
          name: input.name,
          color: input.color ?? PROJECT_COLORS[Math.floor(Math.random() * PROJECT_COLORS.length)],
          description: input.description,
          createdAt: new Date().toISOString(),
        };
        set((s) => ({ projects: [...s.projects, p] }));
        return p;
      },
      updateProject: (id, patch) =>
        set((s) => ({ projects: s.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)) })),
      deleteProject: (id) =>
        set((s) => ({
          projects: s.projects.filter((p) => p.id !== id),
          tasks: s.tasks.map((t) => (t.projectId === id ? { ...t, projectId: null } : t)),
        })),

      addNote: (input) => {
        const n: Note = {
          id: uid("n"),
          title: input.title,
          content: input.content ?? "",
          tags: input.tags ?? [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        set((s) => ({ notes: [n, ...s.notes] }));
        return n;
      },
      updateNote: (id, patch) =>
        set((s) => ({
          notes: s.notes.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: new Date().toISOString() } : n)),
        })),
      deleteNote: (id) => set((s) => ({ notes: s.notes.filter((n) => n.id !== id) })),

      pushActivity: (kind, message, detail) =>
        set((s) => ({
          activity: [{ id: uid("a"), kind, message, detail, at: new Date().toISOString() }, ...s.activity].slice(0, 120),
        })),
      addSession: (turn) =>
        set((s) => ({
          sessions: [
            { ...turn, id: uid("s"), at: turn.at ?? new Date().toISOString() },
            ...s.sessions,
          ].slice(0, 200),
        })),
      clearSessions: () => set({ sessions: [] }),
      dismissInsight: (id) =>
        set((s) => ({ dismissedInsights: [...new Set([...s.dismissedInsights, id])] })),
      restoreInsight: (id) =>
        set((s) => ({ dismissedInsights: s.dismissedInsights.filter((x) => x !== id) })),

      setSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      setSidebarCollapsed: (v) => set((s) => ({ settings: { ...s.settings, sidebarCollapsed: v } })),

      resetDemo: () => set({ ...makeSeed() }),
      clearAll: () =>
        set({
          tasks: [],
          events: [],
          projects: [],
          notes: [],
          activity: [],
          sessions: [],
          dismissedInsights: [],
        }),
    }),
    {
      name: "nova-store-v1",
      partialize: (s) => ({
        tasks: s.tasks,
        events: s.events,
        projects: s.projects,
        notes: s.notes,
        activity: s.activity,
        sessions: s.sessions,
        dismissedInsights: s.dismissedInsights,
        settings: s.settings,
      }),
      version: 1,
    },
  ),
);

export const providerOrder: AiProviderId[] = PROV_ORDER;

export const PROJECT_COLORS_LIST = PROJECT_COLORS;

/** convenience selectors */
export const eventsOnDay = (events: CalendarEvent[], d: Date) =>
  events.filter((e) => dayKey(e.start) === dayKey(d));

export const tasksDueOnDay = (tasks: Task[], d: Date) =>
  tasks.filter((t) => t.dueAt && dayKey(t.dueAt) === dayKey(d));
