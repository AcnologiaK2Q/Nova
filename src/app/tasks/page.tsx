"use client";

import { useMemo, useState } from "react";
import { motion } from "motion/react";
import Link from "next/link";
import {
  Check,
  Circle,
  Clock,
  Flag,
  ListTodo,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { dayKey, fmtTime, isOverdue, relativeDueLabel } from "@/lib/date";
import { useDialog } from "@/lib/nova";
import { useNova } from "@/lib/store";
import type { Priority, Task, TaskStatus } from "@/lib/types";
import { cn, matchScore, normalize } from "@/lib/utils";
import { Badge, Button, Card, Dialog, EmptyState, Input, Label, Select, Textarea } from "@/components/ui";

const PRIORITY_ORDER: Record<Priority, number> = { high: 0, medium: 1, low: 2 };
const PRIORITY_TONE: Record<Priority, "rose" | "amber" | "dim"> = {
  high: "rose",
  medium: "amber",
  low: "dim",
};

type SortKey = "due" | "priority" | "created";

export default function TasksPage() {
  const tasks = useNova((s) => s.tasks);
  const projects = useNova((s) => s.projects);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | TaskStatus>("all");
  const [priority, setPriority] = useState<"all" | Priority>("all");
  const [projectId, setProjectId] = useState("all");
  const [sort, setSort] = useState<SortKey>("due");

  const filtered = useMemo(() => {
    let list = [...tasks];
    if (status !== "all") list = list.filter((t) => t.status === status);
    if (priority !== "all") list = list.filter((t) => t.priority === priority);
    if (projectId !== "all") list = list.filter((t) => t.projectId === projectId);
    if (query.trim()) {
      const q = normalize(query);
      list = list
        .map((t) => ({ t, s: matchScore(q, t.title) + (t.tags.some((tag) => normalize(tag).includes(q)) ? 0.3 : 0) }))
        .filter((x) => x.s > 0.25)
        .sort((a, b) => b.s - a.s)
        .map((x) => x.t);
    }
    list.sort((a, b) => {
      if (sort === "due") return (a.dueAt ?? "9999").localeCompare(b.dueAt ?? "9999");
      if (sort === "priority") return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
      return b.createdAt.localeCompare(a.createdAt);
    });
    return list;
  }, [tasks, status, priority, projectId, query, sort]);

  const open = filtered.filter((t) => t.status !== "done");
  const done = filtered.filter((t) => t.status === "done");
  const openCount = tasks.filter((t) => t.status !== "done").length;
  const doneCount = tasks.filter((t) => t.status === "done").length;

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-5 sm:px-6">
      {/* header */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div>
          <h1 className="font-display text-xl font-bold tracking-wide text-ink">Tasks</h1>
          <p className="mt-0.5 text-xs text-ink-faint">
            {openCount} open · {doneCount} completed, or just tell Nova:{" "}
            <span className="text-primary">“Remind me to submit my documents Friday”</span>
          </p>
        </div>
        <div className="ml-auto flex gap-2">
          {doneCount > 0 && (
            <Button variant="outline" size="sm" onClick={() => useNova.getState().clearCompletedTasks()}>
              <Trash2 className="h-3.5 w-3.5" /> Clear completed
            </Button>
          )}
          <Button variant="primary" size="sm" onClick={() => useDialog.getState().open("task")}>
            <Plus className="h-3.5 w-3.5" /> New task
          </Button>
        </div>
      </div>

      {/* toolbar */}
      <Card className="mb-3 p-2.5">
        <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
          <div className="relative col-span-2 md:col-span-1">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
            <Input className="pl-8" placeholder="Search tasks…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <Select value={status} onChange={(e) => setStatus(e.target.value as never)}>
            <option value="all">All statuses</option>
            <option value="todo">To do</option>
            <option value="in_progress">In progress</option>
            <option value="done">Completed</option>
          </Select>
          <Select value={priority} onChange={(e) => setPriority(e.target.value as never)}>
            <option value="all">All priorities</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </Select>
          <Select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
            <option value="all">All projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </Select>
          <Select value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
            <option value="due">Sort: due date</option>
            <option value="priority">Sort: priority</option>
            <option value="created">Sort: newest</option>
          </Select>
        </div>
      </Card>

      {/* open tasks */}
      <TaskGroup title={`Open · ${open.length}`} tasks={open} projects={projects} />
      {/* done */}
      {done.length > 0 && <TaskGroup title={`Completed · ${done.length}`} tasks={done} projects={projects} dim />}
      {filtered.length === 0 && (
        <Card>
          <EmptyState
            icon={<ListTodo className="h-6 w-6" />}
            title="No tasks match"
            hint="Try clearing filters, or ask Nova to add something."
            action={
              <Button variant="primary" size="sm" onClick={() => useDialog.getState().open("task")}>
                <Plus className="h-3.5 w-3.5" /> New task
              </Button>
            }
          />
        </Card>
      )}
    </div>
  );
}

function TaskGroup({ title, tasks, projects, dim }: { title: string; tasks: Task[]; projects: { id: string; name: string; color: string }[]; dim?: boolean }) {
  const [editing, setEditing] = useState<Task | null>(null);

  return (
    <div className="mb-4">
      <div className="status-kicker mb-2 px-1 text-[10px] font-semibold text-ink-faint">{title}</div>
      <div className="space-y-1">
        {tasks.map((t) => (
          <TaskRow key={t.id} task={t} projects={projects} dim={dim} onEdit={() => setEditing(t)} />
        ))}
      </div>
      <TaskEditDialog task={editing} onClose={() => setEditing(null)} />
    </div>
  );
}

function TaskRow({
  task,
  projects,
  dim,
  onEdit,
}: {
  task: Task;
  projects: { id: string; name: string; color: string }[];
  dim?: boolean;
  onEdit(): void;
}) {
  const done = task.status === "done";
  const overdue = !done && isOverdue(task.dueAt);
  const project = task.projectId ? projects.find((p) => p.id === task.projectId) : null;

  const toggle = () => {
    const s = useNova.getState();
    s.completeTask(task.id, !done);
    s.pushActivity("task", done ? `Reopened task “${task.title}”` : `Completed task “${task.title}” ✓`);
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "group flex items-center gap-3 rounded-xl border border-white/[0.05] bg-white/[0.015] px-3 py-2.5 transition-all hover:border-white/10 hover:bg-white/[0.035]",
        done && "opacity-60",
      )}
    >
      <button
        onClick={toggle}
        className={cn(
          "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-all",
          done ? "border-emerald/50 bg-emerald/20 text-emerald" : "border-white/20 text-transparent hover:border-primary/60 hover:text-primary",
        )}
      >
        {done ? <Check className="h-3 w-3" /> : <Circle className="h-3 w-3" />}
      </button>

      <div className="min-w-0 flex-1">
        <div className={cn("flex items-center gap-2", done && "text-ink-faint")}>
          <span className={cn("truncate text-sm font-medium", done ? "line-through" : "text-ink")}>{task.title}</span>
          {task.description && <span className="hidden truncate text-xs text-ink-faint sm:inline">· {task.description}</span>}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          {task.dueAt && (
            <span className={cn(
              "inline-flex items-center gap-1 font-mono text-[10px]",
              overdue ? "text-rose" : done ? "text-ink-faint" : "text-ink-dim",
            )}>
              <Clock className="h-3 w-3" />
              {relativeDueLabel(task.dueAt)} · {fmtTime(task.dueAt)}
            </span>
          )}
          {project && (
            <Link href="/projects" className="inline-flex items-center gap-1 font-mono text-[10px]" style={{ color: project.color }}>
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: project.color }} />
              {project.name}
            </Link>
          )}
          {task.tags.map((tag) => (
            <span key={tag} className="rounded bg-white/[0.05] px-1.5 py-0.5 font-mono text-[9px] text-ink-faint">#{tag}</span>
          ))}
        </div>
      </div>

      <Badge tone={PRIORITY_TONE[task.priority]} className="hidden sm:inline-flex">
        <Flag className="h-2.5 w-2.5" /> {task.priority}
      </Badge>

      <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
        <button onClick={onEdit} className="rounded-md p-1.5 text-ink-faint transition-colors hover:bg-white/5 hover:text-ink" title="Edit">
          <Pencil className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={() => {
            useNova.getState().deleteTask(task.id);
            useNova.getState().pushActivity("task", `Deleted task “${task.title}”`);
          }}
          className="rounded-md p-1.5 text-ink-faint transition-colors hover:bg-rose/10 hover:text-rose"
          title="Delete"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </motion.div>
  );
}

/** small edit dialog for inline editing */
function TaskEditDialog({ task, onClose }: { task: Task | null; onClose(): void }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");
  const [dueDate, setDueDate] = useState("");
  const [dueTime, setDueTime] = useState("17:00");
  const [projectId, setProjectId] = useState("");
  const [tags, setTags] = useState("");
  const projects = useNova((s) => s.projects);

  const key = task?.id ?? "none";

  // seed state when task changes (use key to reset)
  const [seeded, setSeeded] = useState(false);
  if (task && !seeded) {
    setTitle(task.title);
    setDescription(task.description ?? "");
    setPriority(task.priority);
    setDueDate(task.dueAt ? dayKey(task.dueAt) : "");
    setDueTime(task.dueAt ? new Date(task.dueAt).toTimeString().slice(0, 5) : "17:00");
    setProjectId(task.projectId ?? "");
    setTags(task.tags.join(", "));
    setSeeded(true);
  }
  if (!task && seeded) setSeeded(false);

  const save = () => {
    if (!task || !title.trim()) return;
    const s = useNova.getState();
    const dueAt =
      dueDate && dueTime
        ? (() => {
            const [h, m] = dueTime.split(":").map(Number);
            const d = new Date(`${dueDate}T00:00:00`);
            d.setHours(h, m, 0, 0);
            return d.toISOString();
          })()
        : null;
    s.updateTask(task.id, {
      title: title.trim(),
      description: description.trim() || undefined,
      priority,
      dueAt,
      projectId: projectId || null,
      tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
    });
    s.pushActivity("task", `Updated task “${title.trim()}”`);
    onClose();
  };

  return (
    <Dialog open={Boolean(task)} onClose={onClose} title="Edit task" kicker="ORGANIZE · TASKS" key={key}>
      <div className="space-y-3.5">
        <div>
          <Label>Title</Label>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div>
          <Label>Description</Label>
          <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Priority</Label>
            <Select value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </Select>
          </div>
          <div>
            <Label>Project</Label>
            <Select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
              <option value="">None</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Due date</Label>
            <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </div>
          <div>
            <Label>Due time</Label>
            <Input type="time" value={dueTime} onChange={(e) => setDueTime(e.target.value)} />
          </div>
        </div>
        <div>
          <Label>Tags</Label>
          <Input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="comma separated" />
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={save}>Save changes</Button>
        </div>
      </div>
    </Dialog>
  );
}
