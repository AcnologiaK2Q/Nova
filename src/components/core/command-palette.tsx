"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import {
  CalendarPlus,
  ClipboardList,
  FolderKanban,
  LayoutDashboard,
  Lightbulb,
  ListTodo,
  Mic,
  Plus,
  Search,
  Sparkles,
  StickyNote,
  Timer,
  Trash2,
  Database,
  BookOpen,
} from "lucide-react";
import { publishCommand } from "@/lib/nova";
import { cn, modKey } from "@/lib/utils";
import { Kbd } from "@/components/ui";

interface PaletteItem {
  id: string;
  label: string;
  hint?: string;
  icon: React.ReactNode;
  kind: "nav" | "action" | "command";
  run(): void;
}

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  const items = useMemo<PaletteItem[]>(() => {
    const nav: PaletteItem[] = [
      { id: "nav-overview", label: "Command Center", hint: "Overview", icon: <LayoutDashboard className="h-4 w-4" />, kind: "nav", run: () => router.push("/") },
      { id: "nav-tasks", label: "Tasks", hint: "Organize", icon: <ListTodo className="h-4 w-4" />, kind: "nav", run: () => router.push("/tasks") },
      { id: "nav-calendar", label: "Calendar", hint: "Organize", icon: <CalendarPlus className="h-4 w-4" />, kind: "nav", run: () => router.push("/calendar") },
      { id: "nav-projects", label: "Projects", hint: "Organize", icon: <FolderKanban className="h-4 w-4" />, kind: "nav", run: () => router.push("/projects") },
      { id: "nav-notes", label: "Notes", hint: "Organize", icon: <StickyNote className="h-4 w-4" />, kind: "nav", run: () => router.push("/notes") },
      { id: "nav-memory", label: "Memory", hint: "Intelligence", icon: <Database className="h-4 w-4" />, kind: "nav", run: () => router.push("/memory") },
      { id: "nav-insights", label: "Insights", hint: "Intelligence", icon: <Lightbulb className="h-4 w-4" />, kind: "nav", run: () => router.push("/insights") },
      { id: "nav-knowledge", label: "Knowledge", hint: "Intelligence", icon: <BookOpen className="h-4 w-4" />, kind: "nav", run: () => router.push("/knowledge") },
    ];
    const actions: PaletteItem[] = [
      { id: "act-task", label: "New Task", hint: "Quick action", icon: <Plus className="h-4 w-4" />, kind: "action", run: () => publishCommand("nova:new-task") },
      { id: "act-event", label: "New Calendar Event", hint: "Quick action", icon: <CalendarPlus className="h-4 w-4" />, kind: "action", run: () => publishCommand("nova:new-event") },
      { id: "act-plan", label: "Plan My Day", hint: "Quick action", icon: <ClipboardList className="h-4 w-4" />, kind: "action", run: () => publishCommand("Plan my day") },
      { id: "act-focus", label: "Start Focus Session", hint: "Quick action", icon: <Timer className="h-4 w-4" />, kind: "action", run: () => publishCommand("Start a focus session") },
      { id: "act-clear", label: "Clear Completed Tasks", hint: "Quick action", icon: <Trash2 className="h-4 w-4" />, kind: "action", run: () => publishCommand("Clear my completed tasks") },
      { id: "act-voice", label: "Talk to Nova", hint: `Voice (${modKey()}J)`, icon: <Mic className="h-4 w-4" />, kind: "action", run: () => publishCommand("nova:voice") },
    ];
    const commands: PaletteItem[] = [
      { id: "cmd-schedule", label: "Schedule two hours of calculus tomorrow", icon: <Sparkles className="h-4 w-4" />, kind: "command", run: () => publishCommand("Schedule two hours of calculus tomorrow") },
      { id: "cmd-plan", label: "I have an exam next week, make me a study plan", icon: <Sparkles className="h-4 w-4" />, kind: "command", run: () => publishCommand("I have an exam next week. Make me a study plan") },
      { id: "cmd-focus", label: "What should I focus on right now?", icon: <Sparkles className="h-4 w-4" />, kind: "command", run: () => publishCommand("What should I focus on right now?") },
      { id: "cmd-find", label: "Find me two free hours this weekend and schedule a study session", icon: <Sparkles className="h-4 w-4" />, kind: "command", run: () => publishCommand("Find me two free hours this weekend and schedule a study session") },
    ];
    return [...nav, ...actions, ...commands];
  }, [router]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.label.toLowerCase().includes(q) ||
        (i.hint ?? "").toLowerCase().includes(q) ||
        i.kind === "command",
    );
  }, [items, query]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (open) {
      setQuery("");
      setIndex(0);
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open]);

  useEffect(() => setIndex(0), [query]);

  const runItem = (item: PaletteItem) => {
    setOpen(false);
    item.run();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[90] flex items-start justify-center px-4 pt-[12vh]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
        >
          <div className="absolute inset-0 bg-black/55 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: -6 }}
            transition={{ type: "spring", stiffness: 420, damping: 34 }}
            className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-white/10 bg-[#0a0f1c]/95 shadow-2xl shadow-black/60 backdrop-blur-xl"
          >
            <div className="flex items-center gap-3 border-b border-white/5 px-4 py-3">
              <Search className="h-4 w-4 shrink-0 text-ink-faint" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && filtered[index]) runItem(filtered[index]);
                  if (e.key === "ArrowDown") setIndex((i) => Math.min(filtered.length - 1, i + 1));
                  if (e.key === "ArrowUp") setIndex((i) => Math.max(0, i - 1));
                }}
                placeholder="Search commands, pages, actions…"
                className="h-8 flex-1 bg-transparent text-sm text-ink placeholder:text-ink-faint"
              />
              <Kbd>esc</Kbd>
            </div>
            <div className="max-h-[46vh] overflow-y-auto p-2">
              {filtered.length === 0 && (
                <div className="px-3 py-8 text-center text-sm text-ink-faint">
                  No matches. Just ask Nova in the command bar instead.
                </div>
              )}
              {filtered.map((item, i) => (
                <button
                  key={item.id}
                  onMouseEnter={() => setIndex(i)}
                  onClick={() => runItem(item)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors",
                    i === index ? "bg-primary/10 text-ink" : "text-ink-dim",
                  )}
                >
                  <span className={cn("flex h-7 w-7 items-center justify-center rounded-md", i === index ? "bg-primary/15 text-primary" : "bg-white/5 text-ink-faint")}>
                    {item.icon}
                  </span>
                  <span className="flex-1 truncate text-sm">{item.label}</span>
                  {item.hint && (
                    <span className={cn("font-mono text-[10px] uppercase tracking-wider", i === index ? "text-primary/80" : "text-ink-faint")}>
                      {item.hint}
                    </span>
                  )}
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between border-t border-white/5 px-4 py-2 text-[10px] text-ink-faint">
              <span>↑↓ navigate · Enter run</span>
              <span className="flex items-center gap-1">
                <Kbd>{modKey()}</Kbd>
                <Kbd>J</Kbd> voice
              </span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
