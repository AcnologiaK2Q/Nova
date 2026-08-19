"use client";

import { Bot, Cpu, Database, Eraser, MessageSquare, Wrench } from "lucide-react";
import { publishCommand } from "@/lib/nova";
import { useNova } from "@/lib/store";
import { cn, relativeTime } from "@/lib/utils";
import { Badge, Button, Card, EmptyState } from "@/components/ui";

const KIND_TONE: Record<string, string> = {
  task: "text-emerald",
  calendar: "text-primary",
  project: "text-violet",
  note: "text-amber",
  system: "text-ink-dim",
  agent: "text-violet",
  focus: "text-amber",
  success: "text-primary",
};

export default function MemoryPage() {
  const sessions = useNova((s) => s.sessions);
  const activity = useNova((s) => s.activity);
  const tasks = useNova((s) => s.tasks);
  const events = useNova((s) => s.events);
  const notes = useNova((s) => s.notes);

  const memories = tasks.length + events.length + notes.length;
  const toolCalls = sessions.reduce((n, s) => n + s.toolCalls.length, 0);
  const stats = [
    { label: "Memories stored", value: memories.toLocaleString(), icon: <Database className="h-4 w-4" />, tone: "text-primary" },
    { label: "Session turns", value: sessions.length, icon: <MessageSquare className="h-4 w-4" />, tone: "text-violet" },
    { label: "Tool calls", value: toolCalls, icon: <Wrench className="h-4 w-4" />, tone: "text-teal" },
    { label: "Activity events", value: activity.length, icon: <Cpu className="h-4 w-4" />, tone: "text-amber" },
  ];

  return (
    <div className="mx-auto max-w-[1000px] px-4 py-5 sm:px-6">
      <div className="mb-4 flex items-center gap-3">
        <div>
          <h1 className="font-display text-xl font-bold tracking-wide text-ink">Memory</h1>
          <p className="mt-0.5 text-xs text-ink-faint">Everything Nova knows and has done: your session log and command history.</p>
        </div>
        <Button variant="outline" size="sm" className="ml-auto" onClick={() => useNova.getState().clearSessions()}>
          <Eraser className="h-3.5 w-3.5" /> Clear sessions
        </Button>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label} className="p-4">
            <span className={cn("flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.04]", s.tone)}>{s.icon}</span>
            <div className="mt-2.5 font-display text-2xl font-bold text-ink">{s.value}</div>
            <div className="mt-0.5 text-[11px] text-ink-faint">{s.label}</div>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* sessions */}
        <Card className="h-fit">
          <div className="flex items-center justify-between px-4 pt-3.5 pb-2.5">
            <h3 className="font-display text-sm font-semibold text-ink">Session Log</h3>
            <Badge tone="cyan">{sessions.length} turns</Badge>
          </div>
          <div className="max-h-[520px] space-y-2 overflow-y-auto px-3 pb-3.5">
            {sessions.length === 0 && (
              <EmptyState icon={<Bot className="h-6 w-6" />} title="No sessions yet" hint="Ask Nova something. Every exchange is stored here." />
            )}
            {sessions.map((s) => (
              <div key={s.id} className="rounded-lg border border-white/[0.05] bg-white/[0.015] p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[9px] uppercase tracking-wider text-ink-faint">{relativeTime(s.at)} · {s.durationMs}ms</span>
                  <span className="font-mono text-[9px] text-primary">{s.toolCalls.length} tool call{s.toolCalls.length === 1 ? "" : "s"}</span>
                </div>
                <p className="mt-1.5 text-[13px] font-medium text-ink">“{s.input}”</p>
                <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-ink-dim">{s.output}</p>
                {s.toolCalls.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {s.toolCalls.map((tc, i) => (
                      <span key={i} className="rounded bg-primary/[0.07] px-1.5 py-0.5 font-mono text-[9px] text-primary">
                        <Wrench className="mr-1 inline h-2.5 w-2.5" />
                        {tc.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>

        {/* activity history */}
        <Card className="h-fit">
          <div className="flex items-center justify-between px-4 pt-3.5 pb-2.5">
            <h3 className="font-display text-sm font-semibold text-ink">Command History</h3>
            <Badge tone="dim">{activity.length} events</Badge>
          </div>
          <div className="max-h-[520px] space-y-0.5 overflow-y-auto px-3 pb-3.5">
            {activity.length === 0 && <EmptyState title="Nothing yet" hint="Actions Nova takes appear here." />}
            {activity.map((a) => (
              <div key={a.id} className="flex items-start gap-2.5 rounded-lg px-2 py-1.5 hover:bg-white/[0.03]">
                <span className={cn("mt-1 h-1.5 w-1.5 shrink-0 rounded-full", a.kind === "task" ? "bg-emerald" : a.kind === "calendar" ? "bg-primary" : a.kind === "project" ? "bg-violet" : a.kind === "note" ? "bg-amber" : a.kind === "success" ? "bg-primary" : "bg-white/20")} />
                <div className="min-w-0 flex-1">
                  <p className={cn("truncate text-xs", KIND_TONE[a.kind] ?? "text-ink/90")}>{a.message}</p>
                  <p className="font-mono text-[9px] uppercase tracking-wider text-ink-faint">{relativeTime(a.at)}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="border-t border-white/[0.05] px-4 py-2.5">
            <button onClick={() => publishCommand("What should I focus on right now?")} className="text-[11px] text-primary transition-colors hover:text-primary-soft">
              Ask Nova to review your memory →
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
}
