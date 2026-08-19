"use client";

import { BookOpen, FileText, FlaskConical, Globe, Sparkles, Workflow } from "lucide-react";
import { publishCommand } from "@/lib/nova";
import { Badge, Button, Card } from "@/components/ui";

const CAPABILITIES = [
  {
    icon: <Globe className="h-5 w-5" />,
    title: "Web Search",
    desc: "Nova browses the live web to answer questions, check facts and pull current info without tab switching.",
    sample: "Search the web for the latest Waterloo application deadlines",
    tone: "text-primary bg-primary/10 border-primary/25",
    status: "Planned",
  },
  {
    icon: <FileText className="h-5 w-5" />,
    title: "File Analysis",
    desc: "Upload documents, PDFs and notes; Nova reads, summarizes and extracts the action items.",
    sample: "Summarize my uploaded chemistry notes and list what to review",
    tone: "text-violet bg-violet/10 border-violet/25",
    status: "Planned",
  },
  {
    icon: <FlaskConical className="h-5 w-5" />,
    title: "Research Agent",
    desc: "Delegate open-ended research: gather sources, compare options and deliver a structured brief.",
    sample: "Research the best universities for computer science in Canada",
    tone: "text-teal bg-teal/10 border-teal/25",
    status: "Planned",
  },
  {
    icon: <Workflow className="h-5 w-5" />,
    title: "Automations",
    desc: "Reusable workflows (morning briefings, weekly reviews, deadline sweeps) triggered on schedule or voice.",
    sample: "Set up a daily morning briefing automation",
    tone: "text-amber bg-amber/10 border-amber/25",
    status: "Planned",
  },
];

export default function KnowledgePage() {
  return (
    <div className="mx-auto max-w-[1000px] px-4 py-5 sm:px-6">
      <div className="mb-4">
        <h1 className="font-display text-xl font-bold tracking-wide text-ink">Knowledge & Capabilities</h1>
        <p className="mt-0.5 text-xs text-ink-faint">
          The extensions planned for Nova. The core (tasks, calendar, projects, notes) is fully operational today.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {CAPABILITIES.map((c) => (
          <Card key={c.title} className="p-5">
            <div className="flex items-start justify-between">
              <span className={`flex h-10 w-10 items-center justify-center rounded-xl border ${c.tone}`}>{c.icon}</span>
              <Badge tone="dim">{c.status}</Badge>
            </div>
            <h3 className="mt-3 font-display text-[15px] font-semibold text-ink">{c.title}</h3>
            <p className="mt-1 text-[12px] leading-relaxed text-ink-dim">{c.desc}</p>
            <div className="mt-3 rounded-lg border border-white/[0.05] bg-white/[0.02] px-3 py-2 font-mono text-[10px] text-ink-faint">
              “{c.sample}”
            </div>
            <Button variant="soft" size="sm" className="mt-3" onClick={() => publishCommand(c.sample)}>
              <Sparkles className="h-3.5 w-3.5" /> Ask Nova
            </Button>
          </Card>
        ))}
      </div>

      <div className="mt-6 rounded-xl border border-primary/15 bg-primary/[0.03] p-4">
        <div className="flex items-center gap-2.5">
          <BookOpen className="h-4 w-4 shrink-0 text-primary" />
          <p className="text-xs leading-relaxed text-ink-dim">
            The capability architecture is ready: every skill plugs into the same tool system that already drives your
            tasks and calendar. Ask Nova for something and it will tell you exactly what it can and can't do yet.
          </p>
        </div>
      </div>
    </div>
  );
}
