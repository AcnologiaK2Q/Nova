"use client";

import { useMemo } from "react";
import { motion } from "motion/react";
import { AICore } from "@/components/core/ai-core";
import {
  ActivityFeed,
  InsightsCard,
  QuickActions,
  TimelineCard,
  TodayOverview,
} from "@/components/dashboard";
import { dayKey, fmtTime } from "@/lib/date";
import { publishCommand, useNovaStatus } from "@/lib/nova";
import { useNova } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Card, CardHeader, ProgressRing } from "@/components/ui";

function SatelliteChip({
  className,
  children,
  delay = 0,
}: {
  className?: string;
  children: React.ReactNode;
  delay?: number;
}) {
  return (
    <div className={cn("absolute hidden xl:block", className)} style={{ animationDelay: `${delay}s` }}>
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: delay, duration: 0.5 }}
        className="float-y rounded-xl border border-white/[0.08] bg-[#0a0f1c]/80 px-3 py-2 backdrop-blur-md"
      >
        {children}
      </motion.div>
    </div>
  );
}

const COMMAND_CHIPS = [
  { label: "Plan my day", cmd: "Plan my day" },
  { label: "Schedule study session", cmd: "Schedule a study session tomorrow at 4" },
  { label: "Clear completed tasks", cmd: "Clear my completed tasks" },
  { label: "What should I focus on?", cmd: "What should I focus on right now?" },
];

export default function CommandCenter() {
  const phase = useNovaStatus((s) => s.phase);
  const speaking = useNovaStatus((s) => s.speaking);
  const actionLabel = useNovaStatus((s) => s.actionLabel);
  // the orb keeps “speaking” while Nova reads its reply out loud
  const coreState = speaking && phase === "idle" ? "speaking" : phase;
  const tasks = useNova((s) => s.tasks);
  const events = useNova((s) => s.events);
  const notes = useNova((s) => s.notes);
  const projects = useNova((s) => s.projects);

  const now = new Date();
  const key = dayKey(now);

  const stats = useMemo(() => {
    const openTasks = tasks.filter((t) => t.status !== "done").length;
    const nextEvent = events
      .filter((e) => new Date(e.end).getTime() >= now.getTime())
      .sort((a, b) => a.start.localeCompare(b.start))[0];
    const memories = tasks.length + events.length + notes.length;
    const dayPct = Math.round(((now.getHours() * 60 + now.getMinutes()) / (24 * 60)) * 100);
    return { openTasks, nextEvent, memories, dayPct };
  }, [tasks, events, notes, now]);

  return (
    <div className="mx-auto max-w-[1440px] px-3 py-4 sm:px-5">
      <div className="grid grid-cols-12 gap-3 sm:gap-4">
        {/* left rail */}
        <div className="order-2 col-span-12 space-y-4 lg:order-1 lg:col-span-3">
          <TodayOverview />
          <QuickActions />
        </div>

        {/* core */}
        <div className="order-1 col-span-12 lg:order-2 lg:col-span-6">
          <Card glow className="relative overflow-visible px-4 pb-6 pt-4 sm:px-8">
            <div className="status-kicker mb-1 flex items-center justify-center gap-2 text-[9px] font-semibold text-ink-faint">
              <span className="h-px w-10 bg-gradient-to-r from-transparent to-primary/40" />
              AI CORE
              <span className="h-px w-10 bg-gradient-to-l from-transparent to-primary/40" />
            </div>
            <AICore state={coreState} actionLabel={actionLabel} className="mx-auto w-[min(78vw,380px)]" />

            {/* satellite stats */}
            <SatelliteChip className="left-2 top-[22%]" delay={0.1}>
              <div className="status-kicker text-[8px] text-ink-faint">Next</div>
              <div className="mt-0.5 max-w-[130px] truncate text-[11px] font-medium text-ink">
                {stats.nextEvent ? stats.nextEvent.title : "Nothing up next"}
              </div>
              <div className="font-mono text-[9px] text-primary">
                {stats.nextEvent ? fmtTime(stats.nextEvent.start) : "-"}
              </div>
            </SatelliteChip>
            <SatelliteChip className="right-2 top-[22%]" delay={0.2}>
              <div className="status-kicker text-[8px] text-ink-faint">Open tasks</div>
              <div className="mt-0.5 font-display text-lg font-bold text-primary">{stats.openTasks}</div>
            </SatelliteChip>
            <SatelliteChip className="bottom-[16%] left-2" delay={0.3}>
              <div className="status-kicker text-[8px] text-ink-faint">Memory</div>
              <div className="mt-0.5 font-mono text-[11px] font-medium text-violet">
                {stats.memories.toLocaleString()} entries
              </div>
            </SatelliteChip>
            <SatelliteChip className="bottom-[16%] right-2" delay={0.4}>
              <div className="status-kicker text-[8px] text-ink-faint">Projects</div>
              <div className="mt-0.5 font-mono text-[11px] font-medium text-teal">{projects.length}</div>
            </SatelliteChip>

            {/* example commands */}
            <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
              {COMMAND_CHIPS.map((c) => (
                <button
                  key={c.label}
                  onClick={() => publishCommand(c.cmd)}
                  className="rounded-full border border-white/[0.08] bg-white/[0.02] px-3 py-1.5 text-[11px] text-ink-dim transition-all hover:border-primary/30 hover:bg-primary/[0.06] hover:text-ink"
                >
                  {c.label}
                </button>
              ))}
            </div>
          </Card>
        </div>

        {/* right rail */}
        <div className="order-3 col-span-12 space-y-4 lg:col-span-3">
          <ActivityFeed />
          <InsightsCard />
        </div>
      </div>

      {/* bottom row */}
      <div className="mt-4 grid grid-cols-12 gap-3 sm:gap-4">
        <div className="col-span-12 lg:col-span-8">
          <TimelineCard />
        </div>
        <div className="col-span-12 lg:col-span-4">
          <SystemMonitor />
        </div>
      </div>
    </div>
  );
}

function SystemMonitor() {
  const tasks = useNova((s) => s.tasks);
  const events = useNova((s) => s.events);
  const open = tasks.filter((t) => t.status !== "done").length;
  const done = tasks.filter((t) => t.status === "done").length;
  const weekStart = new Date();
  weekStart.setHours(0, 0, 0, 0);
  weekStart.setDate(weekStart.getDate() - weekStart.getDay() + 1);
  const weekEvents = events.filter((e) => new Date(e.start) >= weekStart).length;

  const metrics = [
    { label: "Task completion", value: tasks.length ? Math.round((done / tasks.length) * 100) : 0, tone: "#34d399" },
    { label: "Week load", value: Math.min(100, Math.round((weekEvents / 12) * 100)), tone: "#22d3ee" },
    { label: "Focus time booked", value: Math.min(100, Math.round((events.filter((e) => e.kind === "focus" || e.kind === "study").length / 10) * 100)), tone: "#a78bfa" },
  ];

  return (
    <Card className="h-full">
      <CardHeader kicker="Telemetry" title="System Monitor" />
      <div className="flex items-center justify-around px-4 pb-5">
        {metrics.map((m) => (
          <div key={m.label} className="flex flex-col items-center gap-1.5">
            <ProgressRing value={m.value} tone={m.tone} size={58} stroke={4} />
            <div className="max-w-[90px] text-center text-[10px] leading-tight text-ink-faint">{m.label}</div>
          </div>
        ))}
      </div>
      <div className="border-t border-white/[0.05] px-4 py-2.5 text-center font-mono text-[9px] uppercase tracking-[0.25em] text-ink-faint">
        Nova v0.1 · {open} open / {done} done
      </div>
    </Card>
  );
}
