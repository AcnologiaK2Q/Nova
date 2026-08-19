"use client";

import { useMemo } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ClipboardList,
  Cpu,
  FolderKanban,
  Lightbulb,
  ListTodo,
  Plus,
  Sparkles,
  StickyNote,
  Timer,
  Zap,
} from "lucide-react";
import { dayKey, fmtTime, isOverdue, relativeDueLabel } from "@/lib/date";
import { computeInsights } from "@/lib/insights";
import { publishCommand } from "@/lib/nova";
import { useNova } from "@/lib/store";
import type { ActivityKind, CalendarEvent, EventKind } from "@/lib/types";
import { cn, relativeTime } from "@/lib/utils";
import { Badge, Card, CardHeader, EmptyState, ProgressRing } from "@/components/ui";

/* ------------------------------------------------------------------ */
/* Today's Overview                                                     */
/* ------------------------------------------------------------------ */

export function TodayOverview() {
  const tasks = useNova((s) => s.tasks);
  const events = useNova((s) => s.events);
  const now = new Date();
  const key = dayKey(now);

  const dueToday = tasks.filter((t) => t.status !== "done" && t.dueAt && dayKey(t.dueAt) === key);
  const completedToday = tasks.filter((t) => t.completedAt && dayKey(t.completedAt) === key);
  const eventsToday = events.filter((e) => dayKey(e.start) === key);
  const nextDeadline = tasks
    .filter((t) => t.status !== "done" && t.dueAt)
    .sort((a, b) => (a.dueAt ?? "").localeCompare(b.dueAt ?? ""))[0];

  const dayProgress = Math.min(100, Math.round(((now.getHours() * 60 + now.getMinutes()) / (24 * 60)) * 100));

  const tiles = [
    {
      label: "Tasks due today",
      value: dueToday.length,
      icon: <ListTodo className="h-3.5 w-3.5" />,
      tone: "text-primary",
      chip: "border-primary/20 bg-primary/10 text-primary",
      hover: "hover:border-primary/35",
    },
    {
      label: "Completed today",
      value: completedToday.length,
      icon: <CheckCircle2 className="h-3.5 w-3.5" />,
      tone: "text-emerald",
      chip: "border-emerald/20 bg-emerald/10 text-emerald",
      hover: "hover:border-emerald/35",
    },
    {
      label: "Events today",
      value: eventsToday.length,
      icon: <CalendarDays className="h-3.5 w-3.5" />,
      tone: "text-violet",
      chip: "border-violet/20 bg-violet/10 text-violet",
      hover: "hover:border-violet/35",
    },
  ];

  return (
    <Card>
      <CardHeader kicker="Context" title="Today's Overview" />
      <div className="space-y-2.5 px-4 pb-4">
        <div className="grid grid-cols-3 gap-2">
          {tiles.map((t) => (
            <div
              key={t.label}
              className={cn(
                "group rounded-lg border border-white/[0.06] bg-gradient-to-b from-white/[0.035] to-transparent p-2.5 transition-all duration-200 hover:-translate-y-0.5",
                t.hover,
              )}
            >
              <span className={cn("flex h-6 w-6 items-center justify-center rounded-md border", t.chip)}>{t.icon}</span>
              <div className={cn("mt-2 font-display text-2xl font-bold tabular-nums", t.tone)}>{t.value}</div>
              <div className="mt-0.5 text-[10px] leading-tight text-ink-faint">{t.label}</div>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-3 rounded-lg border border-white/[0.06] bg-white/[0.02] p-3">
          <ProgressRing value={dayProgress} label={`${dayProgress}%`} sub="day" size={48} />
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-medium uppercase tracking-wider text-ink-faint">Next deadline</div>
            <div className="mt-0.5 truncate text-sm font-medium text-ink">
              {nextDeadline ? nextDeadline.title : "Nothing due, enjoy it"}
            </div>
            {nextDeadline?.dueAt && (
              <div className={cn("mt-0.5 text-[11px]", isOverdue(nextDeadline.dueAt) ? "text-rose" : "text-primary")}>
                {relativeDueLabel(nextDeadline.dueAt)}
              </div>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Today's Timeline                                                     */
/* ------------------------------------------------------------------ */

const EVENT_STYLES: Record<EventKind, { dot: string; text: string }> = {
  event: { dot: "bg-sky", text: "text-sky" },
  study: { dot: "bg-violet", text: "text-violet" },
  exam: { dot: "bg-rose", text: "text-rose" },
  meeting: { dot: "bg-amber", text: "text-amber" },
  focus: { dot: "bg-primary", text: "text-primary" },
  gym: { dot: "bg-teal", text: "text-teal" },
};

export function TimelineCard() {
  const events = useNova((s) => s.events);
  const now = new Date();
  const key = dayKey(now);

  const blocks = useMemo(() => {
    const dayEvents = events
      .filter((e) => dayKey(e.start) === key)
      .sort((a, b) => a.start.localeCompare(b.start));
    const out: Array<{ start: Date; end: Date; ev?: CalendarEvent; free?: boolean }> = [];
    const dayStart = new Date(now); dayStart.setHours(8, 0, 0, 0);
    const dayEnd = new Date(now); dayEnd.setHours(20, 0, 0, 0);
    let cursor = dayStart;
    for (const ev of dayEvents) {
      const s = new Date(ev.start);
      const e = new Date(ev.end);
      if (s > cursor) out.push({ start: cursor, end: s, free: true });
      out.push({ start: s, end: e, ev });
      cursor = new Date(Math.max(cursor.getTime(), e.getTime()));
    }
    if (cursor < dayEnd) out.push({ start: cursor, end: dayEnd, free: true });
    return out;
  }, [events, key, now]);

  const nowMs = now.getTime();
  const nowRow = blocks.findIndex((b) => nowMs >= b.start.getTime() && nowMs < b.end.getTime());

  return (
    <Card>
      <CardHeader
        kicker="Today"
        title="Today's Timeline"
        action={
          <Link href="/calendar" className="flex items-center gap-1 text-[11px] text-primary hover:text-primary-soft">
            Full schedule <ArrowRight className="h-3 w-3" />
          </Link>
        }
      />
      <div className="space-y-0.5 px-3 pb-3.5">
        {blocks.length === 0 && <EmptyState title="Wide open" hint="Nothing scheduled between 8 AM and 8 PM." />}
        {blocks.slice(0, 9).map((b, i) => {
          const isNow = i === nowRow;
          const busy = Boolean(b.ev);
          return (
            <div key={i} className={cn("relative flex items-center gap-3 rounded-lg px-2 py-1.5", isNow && "bg-primary/[0.05]")}>
              {isNow && (
                <motion.span
                  layoutId="timeline-now"
                  className="absolute left-0 top-0 h-full w-[2px] rounded-full bg-primary shadow-[0_0_8px_rgba(34,211,238,0.9)]"
                />
              )}
              <span className={cn("w-[86px] shrink-0 font-mono text-[10px] tabular-nums", busy ? "text-ink-dim" : "text-ink-faint")}>
                {fmtTime(b.start)}
              </span>
              <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", busy ? EVENT_STYLES[b.ev!.kind].dot : "bg-white/15")} />
              <span className={cn("min-w-0 flex-1 truncate text-[13px]", busy ? "text-ink" : "text-ink-faint")}>
                {busy ? b.ev!.title : "Free"}
              </span>
              {busy && <Badge tone={EVENT_STYLES[b.ev!.kind].dot === "bg-rose" ? "rose" : "dim"}>{b.ev!.kind}</Badge>}
              {isNow && <span className="font-mono text-[9px] uppercase tracking-wider text-primary">Now</span>}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Activity feed                                                        */
/* ------------------------------------------------------------------ */

const KIND_ICON: Record<ActivityKind, { icon: React.ReactNode; cls: string; tag: string }> = {
  task: { icon: <CheckCircle2 className="h-3.5 w-3.5" />, cls: "text-emerald bg-emerald/10", tag: "text-emerald border-emerald/20 bg-emerald/[0.06]" },
  calendar: { icon: <CalendarDays className="h-3.5 w-3.5" />, cls: "text-primary bg-primary/10", tag: "text-primary border-primary/20 bg-primary/[0.06]" },
  project: { icon: <FolderKanban className="h-3.5 w-3.5" />, cls: "text-violet bg-violet/10", tag: "text-violet border-violet/20 bg-violet/[0.06]" },
  note: { icon: <StickyNote className="h-3.5 w-3.5" />, cls: "text-amber bg-amber/10", tag: "text-amber border-amber/20 bg-amber/[0.06]" },
  system: { icon: <Cpu className="h-3.5 w-3.5" />, cls: "text-ink-dim bg-white/5", tag: "text-ink-faint border-white/10 bg-white/[0.03]" },
  agent: { icon: <Bot className="h-3.5 w-3.5" />, cls: "text-violet bg-violet/10", tag: "text-violet border-violet/20 bg-violet/[0.06]" },
  focus: { icon: <Zap className="h-3.5 w-3.5" />, cls: "text-amber bg-amber/10", tag: "text-amber border-amber/20 bg-amber/[0.06]" },
  success: { icon: <Sparkles className="h-3.5 w-3.5" />, cls: "text-primary bg-primary/10", tag: "text-primary border-primary/20 bg-primary/[0.06]" },
};

const KIND_TAG: Record<ActivityKind, string> = {
  task: "Task",
  calendar: "Calendar",
  project: "Project",
  note: "Note",
  system: "System",
  agent: "Agent",
  focus: "Focus",
  success: "Nova",
};

export function ActivityFeed() {
  const activity = useNova((s) => s.activity);

  return (
    <Card>
      <CardHeader
        kicker="Live"
        title="Live Activity"
        action={
          <span className="flex items-center gap-1.5 rounded-full border border-emerald/20 bg-emerald/[0.06] px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-emerald">
            <span className="pulse-dot h-1 w-1 rounded-full bg-emerald" /> Live
          </span>
        }
      />
      <div className="space-y-1 px-3 pb-3.5">
        {activity.length === 0 && <EmptyState title="No activity yet" hint="Commands you run will appear here." />}
        {activity.slice(0, 6).map((a, i) => {
          const meta = KIND_ICON[a.kind];
          return (
            <motion.div
              key={a.id}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.04 }}
              className="flex items-start gap-2.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-white/[0.03]"
            >
              <span className={cn("mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md", meta.cls)}>
                {meta.icon}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs leading-snug text-ink/90">{a.message}</p>
                <div className="mt-1 flex items-center gap-2">
                  <span className={cn("rounded-full border px-1.5 py-px font-mono text-[8px] font-medium uppercase tracking-wider", meta.tag)}>
                    {KIND_TAG[a.kind]}
                  </span>
                  <span className="font-mono text-[9px] uppercase tracking-wider text-ink-faint">{relativeTime(a.at)}</span>
                </div>
              </div>
            </motion.div>
          );
        })}
        {activity.length > 6 && (
          <Link href="/memory" className="block pt-1 text-center text-[11px] text-primary hover:text-primary-soft">
            View full history →
          </Link>
        )}
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Quick actions                                                        */
/* ------------------------------------------------------------------ */

export function QuickActions() {
  const actions = [
    { label: "New Task", hint: "Add to your list", icon: <Plus className="h-4 w-4" />, run: () => publishCommand("nova:new-task"), tone: "text-primary bg-primary/10 border-primary/25" },
    { label: "Calendar Event", hint: "Block time", icon: <CalendarPlus className="h-4 w-4" />, run: () => publishCommand("nova:new-event"), tone: "text-violet bg-violet/10 border-violet/25" },
    { label: "Plan My Day", hint: "Nova fills free blocks", icon: <ClipboardList className="h-4 w-4" />, run: () => publishCommand("Plan my day"), tone: "text-teal bg-teal/10 border-teal/25" },
    { label: "Start Focus", hint: "60 min deep work", icon: <Timer className="h-4 w-4" />, run: () => publishCommand("Start a focus session"), tone: "text-amber bg-amber/10 border-amber/25" },
    { label: "Ask Nova", hint: "Type or speak", icon: <Sparkles className="h-4 w-4" />, run: () => publishCommand("nova:focus-bar"), tone: "text-rose bg-rose/10 border-rose/25" },
  ];
  return (
    <Card>
      <CardHeader kicker="Commands" title="Quick Actions" />
      <div className="grid grid-cols-1 gap-1.5 px-3 pb-3.5">
        {actions.map((a) => (
          <button
            key={a.label}
            onClick={a.run}
            className="group flex items-center gap-3 rounded-lg border border-white/[0.05] bg-white/[0.015] px-3 py-2 text-left transition-all hover:border-white/10 hover:bg-white/[0.04]"
          >
            <span className={cn("flex h-7 w-7 items-center justify-center rounded-md border", a.tone)}>{a.icon}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-medium text-ink">{a.label}</span>
              <span className="block text-[10px] text-ink-faint">{a.hint}</span>
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-ink-faint transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
          </button>
        ))}
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Nova Insights                                                        */
/* ------------------------------------------------------------------ */

export function InsightsCard({ limit = 2, compact = true }: { limit?: number; compact?: boolean }) {
  const tasks = useNova((s) => s.tasks);
  const events = useNova((s) => s.events);
  const notes = useNova((s) => s.notes);
  const dismissed = useNova((s) => s.dismissedInsights);

  const insights = useMemo(() => {
    const state = useNova.getState();
    return computeInsights(state).filter((i) => !dismissed.includes(i.id)).slice(0, limit);
  }, [tasks, events, notes, dismissed, limit]);

  return (
    <Card>
      <CardHeader
        kicker="Intelligence"
        title="Nova Insights"
        action={
          <Link href="/insights" className="flex items-center gap-1 text-[11px] text-primary hover:text-primary-soft">
            All <ArrowRight className="h-3 w-3" />
          </Link>
        }
      />
      <div className="space-y-2 px-3 pb-3.5">
        {insights.length === 0 && (
          <EmptyState
            icon={<Lightbulb className="h-5 w-5" />}
            title="All quiet for now"
            hint="Nova watches your patterns and will surface useful suggestions here."
          />
        )}
        {insights.map((ins) => (
          <div key={ins.id} className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3">
            <div className="flex items-start gap-2">
              <span className={cn("mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md", KIND_ICON[ins.icon].cls)}>
                {KIND_ICON[ins.icon].icon}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-medium leading-snug text-ink">{ins.title}</p>
                {!compact && <p className="mt-1 text-[11px] leading-relaxed text-ink-faint">{ins.detail}</p>}
              </div>
            </div>
            <div className="mt-2 flex gap-1.5">
              {ins.actions.includes("plan") && (
                <button onClick={() => publishCommand("Plan my day")} className="rounded-md bg-primary/10 px-2 py-1 text-[10px] font-medium text-primary transition-colors hover:bg-primary/20">
                  Plan It
                </button>
              )}
              {ins.actions.includes("optimize") && (
                <button onClick={() => publishCommand("Optimize my week")} className="rounded-md bg-violet/10 px-2 py-1 text-[10px] font-medium text-violet transition-colors hover:bg-violet/20">
                  Optimize My Week
                </button>
              )}
              {ins.actions.includes("dismiss") && (
                <button onClick={() => useNova.getState().dismissInsight(ins.id)} className="ml-auto rounded-md px-2 py-1 text-[10px] text-ink-faint transition-colors hover:bg-white/5 hover:text-ink">
                  Dismiss
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Overdue alert strip                                                  */
/* ------------------------------------------------------------------ */

export function OverdueStrip() {
  const tasks = useNova((s) => s.tasks);
  const overdue = tasks.filter((t) => t.status !== "done" && isOverdue(t.dueAt));
  if (!overdue.length) return null;
  return (
    <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-rose/20 bg-rose/[0.05] px-4 py-2.5">
      <AlertTriangle className="h-4 w-4 shrink-0 text-rose" />
      <span className="text-sm text-ink">
        {overdue.length} overdue task{overdue.length === 1 ? "" : "s"} -{" "}
        <span className="text-ink-dim">{overdue.slice(0, 2).map((t) => `“${t.title}”`).join(", ")}{overdue.length > 2 ? "…" : ""}</span>
      </span>
      <button
        onClick={() => publishCommand("Plan my day")}
        className="ml-auto shrink-0 rounded-md bg-rose/15 px-2.5 py-1 text-[11px] font-medium text-rose transition-colors hover:bg-rose/25"
      >
        Reschedule
      </button>
    </div>
  );
}
