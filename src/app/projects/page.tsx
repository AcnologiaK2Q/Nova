"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { ArrowLeft, FolderKanban, Pencil, Plus, Trash2 } from "lucide-react";
import { useNova, PROJECT_COLORS_LIST } from "@/lib/store";
import type { Project } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Badge, Button, Card, Dialog, EmptyState, Input, Label, Textarea } from "@/components/ui";

export default function ProjectsPage() {
  const projects = useNova((s) => s.projects);
  const tasks = useNova((s) => s.tasks);
  const [selected, setSelected] = useState<Project | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [quickTask, setQuickTask] = useState("");

  const active = selected ? projects.find((p) => p.id === selected.id) ?? null : null;

  const stats = (id: string) => {
    const list = tasks.filter((t) => t.projectId === id);
    const done = list.filter((t) => t.status === "done").length;
    return { total: list.length, done, pct: list.length ? Math.round((done / list.length) * 100) : 0 };
  };

  if (active) {
    const projTasks = tasks.filter((t) => t.projectId === active.id);
    const open = projTasks.filter((t) => t.status !== "done");
    const done = projTasks.filter((t) => t.status === "done");
    const st = stats(active.id);
    return (
      <div className="mx-auto max-w-[1000px] px-4 py-5 sm:px-6">
        <button onClick={() => setSelected(null)} className="mb-4 flex items-center gap-1.5 text-xs text-ink-faint transition-colors hover:text-ink">
          <ArrowLeft className="h-3.5 w-3.5" /> All projects
        </button>
        <div className="mb-5 flex items-center gap-3">
          <span className="h-10 w-1.5 rounded-full" style={{ background: active.color }} />
          <div className="flex-1">
            <h1 className="font-display text-xl font-bold tracking-wide text-ink">{active.name}</h1>
            {active.description && <p className="mt-0.5 text-xs text-ink-faint">{active.description}</p>}
          </div>
          <Badge tone="dim">{st.total} tasks · {st.pct}% done</Badge>
          <Button variant="outline" size="sm" onClick={() => { setEditing(active); setDialogOpen(true); }}>
            <Pencil className="h-3.5 w-3.5" /> Edit
          </Button>
        </div>

        <Card className="mb-4 p-3">
          <div className="flex items-center gap-2">
            <Input
              value={quickTask}
              onChange={(e) => setQuickTask(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && quickTask.trim()) {
                  useNova.getState().addTask({ title: quickTask.trim(), projectId: active.id });
                  useNova.getState().pushActivity("project", `Added “${quickTask.trim()}” to “${active.name}”`);
                  setQuickTask("");
                }
              }}
              placeholder={`Add a task to ${active.name}… (Enter to save)`}
            />
            <Button variant="primary" size="sm" onClick={() => {
              if (quickTask.trim()) {
                useNova.getState().addTask({ title: quickTask.trim(), projectId: active.id });
                useNova.getState().pushActivity("project", `Added “${quickTask.trim()}” to “${active.name}”`);
                setQuickTask("");
              }
            }}>
              <Plus className="h-3.5 w-3.5" />
            </Button>
          </div>
        </Card>

        <div className="space-y-1.5">
          {open.map((t) => (
            <div key={t.id} className="group flex items-center gap-3 rounded-xl border border-white/[0.05] bg-white/[0.015] px-3 py-2.5">
              <button
                onClick={() => {
                  useNova.getState().completeTask(t.id);
                  useNova.getState().pushActivity("task", `Completed task “${t.title}” ✓`);
                }}
                className="h-4 w-4 rounded-full border border-white/20 transition-colors hover:border-primary/60 hover:bg-primary/20"
              />
              <span className="flex-1 text-sm text-ink">{t.title}</span>
              <span className="font-mono text-[10px] text-ink-faint">{t.tags.map((x) => `#${x}`).join(" ")}</span>
            </div>
          ))}
          {done.map((t) => (
            <div key={t.id} className="flex items-center gap-3 rounded-xl border border-white/[0.04] bg-white/[0.008] px-3 py-2.5 opacity-55">
              <span className="h-4 w-4 rounded-full border border-emerald/40 bg-emerald/20" />
              <span className="flex-1 text-sm text-ink line-through">{t.title}</span>
            </div>
          ))}
          {projTasks.length === 0 && <EmptyState icon={<FolderKanban className="h-6 w-6" />} title="No tasks yet" hint="Add one above or ask Nova: “Add task X to project Y”." />}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-5 sm:px-6">
      <div className="mb-4 flex items-center gap-3">
        <div>
          <h1 className="font-display text-xl font-bold tracking-wide text-ink">Projects</h1>
          <p className="mt-0.5 text-xs text-ink-faint">
            {projects.length} active. Say “Create a project called University and add these tasks” to make one instantly.
          </p>
        </div>
        <Button variant="primary" size="sm" className="ml-auto" onClick={() => { setEditing(null); setDialogOpen(true); }}>
          <Plus className="h-3.5 w-3.5" /> New project
        </Button>
      </div>

      {projects.length === 0 ? (
        <Card>
          <EmptyState icon={<FolderKanban className="h-6 w-6" />} title="No projects yet" hint="Create one, or let Nova scaffold it from a command." />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((p, i) => {
            const st = stats(p.id);
            return (
              <motion.button
                key={p.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                onClick={() => setSelected(p)}
                className="group relative overflow-hidden rounded-xl border border-white/[0.06] bg-white/[0.015] p-4 text-left transition-all hover:-translate-y-0.5 hover:border-white/15 hover:bg-white/[0.03]"
              >
                <span className="absolute inset-x-0 top-0 h-[2px]" style={{ background: p.color, boxShadow: `0 0 14px ${p.color}66` }} />
                <div className="flex items-center justify-between">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: `${p.color}1c`, color: p.color }}>
                    <FolderKanban className="h-4 w-4" />
                  </span>
                  <Badge tone="dim">{st.total} tasks</Badge>
                </div>
                <h3 className="mt-3 font-display text-[15px] font-semibold text-ink">{p.name}</h3>
                {p.description && <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-ink-faint">{p.description}</p>}
                <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/[0.06]">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${st.pct}%` }}
                    transition={{ duration: 0.7, ease: "easeOut" }}
                    className="h-full rounded-full"
                    style={{ background: p.color }}
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[10px] text-ink-faint">
                  <span>{st.pct}% complete</span>
                  <span>{st.done}/{st.total} done</span>
                </div>
              </motion.button>
            );
          })}
        </div>
      )}

      <ProjectDialog
        open={dialogOpen}
        editing={editing}
        onClose={() => setDialogOpen(false)}
        onDelete={(id) => {
          useNova.getState().deleteProject(id);
          useNova.getState().pushActivity("project", "Deleted a project");
        }}
      />
    </div>
  );
}

function ProjectDialog({
  open,
  editing,
  onClose,
  onDelete,
}: {
  open: boolean;
  editing: Project | null;
  onClose(): void;
  onDelete(id: string): void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState(PROJECT_COLORS_LIST[0]);

  const key = editing?.id ?? (open ? "new" : "closed");
  const [seeded, setSeeded] = useState(false);
  if (open && !seeded) {
    setName(editing?.name ?? "");
    setDescription(editing?.description ?? "");
    setColor(editing?.color ?? PROJECT_COLORS_LIST[0]);
    setSeeded(true);
  }
  if (!open && seeded) setSeeded(false);

  const save = () => {
    if (!name.trim()) return;
    const s = useNova.getState();
    if (editing) {
      s.updateProject(editing.id, { name: name.trim(), description: description.trim() || undefined, color });
      s.pushActivity("project", `Updated project “${name.trim()}”`);
    } else {
      s.addProject({ name: name.trim(), description: description.trim() || undefined, color });
      s.pushActivity("project", `Created project “${name.trim()}”`);
    }
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} title={editing ? "Edit project" : "New project"} kicker="ORGANIZE · PROJECTS" key={key}>
      <div className="space-y-3.5">
        <div>
          <Label>Name</Label>
          <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="University…" />
        </div>
        <div>
          <Label>Description</Label>
          <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional…" />
        </div>
        <div>
          <Label>Color</Label>
          <div className="flex gap-2">
            {PROJECT_COLORS_LIST.map((c) => (
              <button
                key={c}
                onClick={() => setColor(c)}
                className={cn("h-7 w-7 rounded-full transition-transform", color === c && "scale-110 ring-2 ring-white/40 ring-offset-2 ring-offset-[#0a0f1c]")}
                style={{ background: c }}
              />
            ))}
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-1">
          {editing && (
            <Button variant="danger" className="mr-auto" onClick={() => { onDelete(editing.id); onClose(); }}>
              <Trash2 className="h-3.5 w-3.5" /> Delete
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={save} disabled={!name.trim()}>
            {editing ? "Save changes" : "Create project"}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
