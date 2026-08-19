"use client";

import { useParams } from "next/navigation";
import { ArrowLeft, Construction, FileText, FlaskConical, Globe, Sparkles, Workflow } from "lucide-react";
import Link from "next/link";
import { publishCommand } from "@/lib/nova";
import { Badge, Button, Card, EmptyState } from "@/components/ui";

const DATA: Record<string, { title: string; desc: string; icon: React.ReactNode; tone: string; examples: string[] }> = {
  web: {
    title: "Web",
    desc: "Live web search, fact-checking and current information retrieval.",
    icon: <Globe className="h-6 w-6" />,
    tone: "text-primary bg-primary/10",
    examples: [
      "Search the web for the latest Waterloo application deadlines",
      "What's the weather like this weekend?",
      "Find recent research on spaced repetition",
    ],
  },
  files: {
    title: "Files",
    desc: "Upload and analyze documents: summaries, key points, and extracted action items.",
    icon: <FileText className="h-6 w-6" />,
    tone: "text-violet bg-violet/10",
    examples: [
      "Summarize my uploaded chemistry notes",
      "Extract deadlines from this PDF",
      "Compare these two documents",
    ],
  },
  research: {
    title: "Research",
    desc: "Delegated research agents that gather sources and return structured briefs.",
    icon: <FlaskConical className="h-6 w-6" />,
    tone: "text-teal bg-teal/10",
    examples: [
      "Research the best universities for computer science in Canada",
      "Compare laptop options under $1500",
      "Brief me on the job market for new grads",
    ],
  },
  automations: {
    title: "Automations",
    desc: "Reusable workflows triggered by schedule, voice, or events.",
    icon: <Workflow className="h-6 w-6" />,
    tone: "text-amber bg-amber/10",
    examples: [
      "Set up a daily morning briefing",
      "Run a weekly review every Sunday evening",
      "Remind me about deadlines every morning",
    ],
  },
};

export default function CapabilityPage() {
  const { slug } = useParams<{ slug: string }>();
  const cap = DATA[slug] ?? null;

  return (
    <div className="mx-auto max-w-[800px] px-4 py-5 sm:px-6">
      <Link href="/knowledge" className="mb-4 flex items-center gap-1.5 text-xs text-ink-faint transition-colors hover:text-ink">
        <ArrowLeft className="h-3.5 w-3.5" /> Knowledge & Capabilities
      </Link>

      {!cap ? (
        <Card><EmptyState icon={<Construction className="h-6 w-6" />} title="Capability not found" hint="This one hasn't been configured yet." /></Card>
      ) : (
        <>
          <div className="mb-6 flex items-center gap-4">
            <span className={`flex h-12 w-12 items-center justify-center rounded-xl ${cap.tone}`}>{cap.icon}</span>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <h1 className="font-display text-xl font-bold tracking-wide text-ink">{cap.title}</h1>
                <Badge tone="amber"><Construction className="h-2.5 w-2.5" /> Coming soon</Badge>
              </div>
              <p className="mt-1 text-sm text-ink-dim">{cap.desc}</p>
            </div>
          </div>

          <Card className="mb-4 p-5">
            <div className="status-kicker mb-3 text-[9px] font-semibold text-primary">SAMPLE COMMANDS</div>
            <div className="space-y-2">
              {cap.examples.map((ex) => (
                <button
                  key={ex}
                  onClick={() => publishCommand(ex)}
                  className="group flex w-full items-center justify-between gap-3 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5 text-left transition-all hover:border-primary/30 hover:bg-primary/[0.05]"
                >
                  <span className="text-[13px] text-ink-dim group-hover:text-ink">“{ex}”</span>
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-primary opacity-0 transition-opacity group-hover:opacity-100" />
                </button>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <div className="status-kicker mb-2 text-[9px] font-semibold text-ink-faint">WHY IT'S NOT LIVE YET</div>
            <p className="text-xs leading-relaxed text-ink-dim">
              This capability rides on the same tool architecture as tasks and calendar: a new tool definition, a new
              provider hookup, and it's in. The command center, task engine, calendar, projects, notes, insights and
              voice control are all fully operational right now.
            </p>
            <Button variant="soft" size="sm" className="mt-3" onClick={() => publishCommand("What can you do?")}>
              <Sparkles className="h-3.5 w-3.5" /> See what Nova can do today
            </Button>
          </Card>
        </>
      )}
    </div>
  );
}
