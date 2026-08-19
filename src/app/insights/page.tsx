"use client";

import { useMemo, useState } from "react";
import { Lightbulb, RefreshCw, RotateCcw } from "lucide-react";
import { computeInsights } from "@/lib/insights";
import { publishCommand } from "@/lib/nova";
import { useNova } from "@/lib/store";
import { cn, relativeTime } from "@/lib/utils";
import { Badge, Button, Card, EmptyState } from "@/components/ui";

export default function InsightsPage() {
  const tasks = useNova((s) => s.tasks);
  const events = useNova((s) => s.events);
  const notes = useNova((s) => s.notes);
  const dismissed = useNova((s) => s.dismissedInsights);
  const [rev, setRev] = useState(0);

  const all = useMemo(() => computeInsights(useNova.getState()), [tasks, events, notes, rev]);
  const active = all.filter((i) => !dismissed.includes(i.id));
  const restored = all.filter((i) => dismissed.includes(i.id));

  return (
    <div className="mx-auto max-w-[900px] px-4 py-5 sm:px-6">
      <div className="mb-4 flex items-center gap-3">
        <div>
          <h1 className="font-display text-xl font-bold tracking-wide text-ink">Nova Insights</h1>
          <p className="mt-0.5 text-xs text-ink-faint">
            Nova watches your tasks, calendar and patterns, then suggests what to do next.
          </p>
        </div>
        <div className="ml-auto flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setRev((r) => r + 1)}>
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </Button>
          <Button variant="primary" size="sm" onClick={() => publishCommand("Plan my day")}>
            <Lightbulb className="h-3.5 w-3.5" /> Optimize Now
          </Button>
        </div>
      </div>

      {active.length === 0 && (
        <Card>
          <EmptyState
            icon={<Lightbulb className="h-6 w-6" />}
            title="No active insights"
            hint="Insights appear as Nova finds patterns: free time with open tasks, looming deadlines, exam gaps, and more."
          />
        </Card>
      )}

      <div className="space-y-2.5">
        {active.map((ins, i) => (
          <Card key={ins.id} className="p-4">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Lightbulb className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-[15px] font-semibold text-ink">{ins.title}</h3>
                  <Badge tone="cyan">Detected {relativeTime(ins.createdAt)}</Badge>
                </div>
                <p className="mt-1.5 text-[13px] leading-relaxed text-ink-dim">{ins.detail}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {ins.actions.includes("plan") && (
                    <Button variant="soft" size="sm" onClick={() => publishCommand("Plan my day")}>
                      Plan It
                    </Button>
                  )}
                  {ins.actions.includes("optimize") && (
                    <Button variant="soft" size="sm" onClick={() => publishCommand("Optimize my week")}>
                      Optimize My Week
                    </Button>
                  )}
                  <Button variant="ghost" size="sm" onClick={() => useNova.getState().dismissInsight(ins.id)}>
                    Dismiss
                  </Button>
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {restored.length > 0 && (
        <div className="mt-8">
          <div className="status-kicker mb-2 text-[10px] font-semibold text-ink-faint">Dismissed · {restored.length}</div>
          <div className="space-y-1.5">
            {restored.map((ins) => (
              <div key={ins.id} className="flex items-center gap-3 rounded-lg border border-white/[0.04] bg-white/[0.01] px-3 py-2 opacity-70">
                <span className="flex-1 text-[13px] text-ink-dim">{ins.title}</span>
                <button
                  onClick={() => useNova.getState().restoreInsight(ins.id)}
                  className="flex items-center gap-1 text-[11px] text-ink-faint transition-colors hover:text-primary"
                >
                  <RotateCcw className="h-3 w-3" /> Restore
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mt-8 rounded-xl border border-white/[0.05] bg-white/[0.015] p-4">
        <div className="status-kicker mb-2 text-[9px] font-semibold text-ink-faint">How Nova reasons</div>
        <p className="text-xs leading-relaxed text-ink-dim">
          Insights are computed live from your data: free time vs. open tasks, upcoming deadlines, overdue items,
          evening study patterns, and gaps between exams and scheduled prep. Dismissed items stay hidden until you restore them.
          This pipeline is provider agnostic, so with a remote model connected, Nova can extend these rules with deeper reasoning.
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {["Free time + tasks", "Deadlines", "Overdue", "Study patterns", "Exam gaps", "Stale notes"].map((x) => (
            <span key={x} className={cn("rounded-full border border-primary/20 bg-primary/[0.05] px-2.5 py-0.5 font-mono text-[10px] text-primary")}>
              {x}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
