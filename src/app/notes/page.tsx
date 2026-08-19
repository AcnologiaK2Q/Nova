"use client";

import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { FileText, Plus, Search, StickyNote, Trash2 } from "lucide-react";
import { useNova } from "@/lib/store";
import type { Note } from "@/lib/types";
import { cn, relativeTime } from "@/lib/utils";
import { Button, Card, EmptyState, Input, Label, Textarea } from "@/components/ui";

export default function NotesPage() {
  const notes = useNova((s) => s.notes);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(notes[0]?.id ?? null);
  const [creating, setCreating] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        n.tags.some((t) => t.toLowerCase().includes(q)),
    );
  }, [notes, query]);

  const selected = notes.find((n) => n.id === selectedId) ?? null;

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-5 sm:px-6">
      <div className="mb-4 flex items-center gap-3">
        <div>
          <h1 className="font-display text-xl font-bold tracking-wide text-ink">Notes</h1>
          <p className="mt-0.5 text-xs text-ink-faint">
            {notes.length} notes in memory. Say “Note down: <span className="text-primary">thermodynamics review done</span>” to add one.
          </p>
        </div>
        <Button
          variant="primary"
          size="sm"
          className="ml-auto"
          onClick={() => {
            setCreating(true);
            const n = useNova.getState().addNote({ title: "Untitled note", content: "" });
            setSelectedId(n.id);
          }}
        >
          <Plus className="h-3.5 w-3.5" /> New note
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-[300px_1fr]">
        {/* list */}
        <Card className="h-fit">
          <div className="relative p-2.5">
            <Search className="absolute left-5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
            <Input className="pl-8" placeholder="Search notes…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <div className="max-h-[62vh] space-y-0.5 overflow-y-auto px-2 pb-2">
            {filtered.length === 0 && (
              <div className="px-3 py-6 text-center text-xs text-ink-faint">No notes found</div>
            )}
            {filtered.map((n) => (
              <button
                key={n.id}
                onClick={() => { setSelectedId(n.id); setCreating(false); }}
                className={cn(
                  "block w-full rounded-lg px-3 py-2.5 text-left transition-colors",
                  selectedId === n.id ? "bg-primary/[0.08]" : "hover:bg-white/[0.03]",
                )}
              >
                <div className="flex items-center gap-2">
                  <StickyNote className={cn("h-3.5 w-3.5 shrink-0", selectedId === n.id ? "text-primary" : "text-ink-faint")} />
                  <span className={cn("truncate text-[13px] font-medium", selectedId === n.id ? "text-ink" : "text-ink-dim")}>
                    {n.title}
                  </span>
                </div>
                <div className="mt-1 pl-5 font-mono text-[9px] uppercase tracking-wider text-ink-faint">
                  {relativeTime(n.updatedAt)} · {n.tags.map((t) => `#${t}`).join(" ") || "untagged"}
                </div>
              </button>
            ))}
          </div>
        </Card>

        {/* editor */}
        <Card className="min-h-[420px]">
          {selected ? (
            <NoteEditor key={selected.id} note={selected} />
          ) : (
            <EmptyState icon={<FileText className="h-6 w-6" />} title="Select a note" hint="Pick a note from the list or create a new one." />
          )}
        </Card>
      </div>
    </div>
  );
}

function NoteEditor({ note }: { note: Note }) {
  const [title, setTitle] = useState(note.title);
  const [content, setContent] = useState(note.content);
  const [tags, setTags] = useState(note.tags.join(", "));

  const save = () => {
    useNova.getState().updateNote(note.id, {
      title: title.trim() || "Untitled note",
      content,
      tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
    });
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-white/[0.05] p-4">
        <div className="flex-1">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} onBlur={save} className="border-transparent bg-transparent px-0 font-display text-lg font-semibold text-ink hover:border-white/10 focus:border-primary/40" />
        </div>
        <Button variant="danger" size="sm" onClick={() => {
          useNova.getState().deleteNote(note.id);
          useNova.getState().pushActivity("note", `Deleted note “${note.title}”`);
        }}>
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>
      <div className="flex-1 p-4">
        <Textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          onBlur={save}
          placeholder="Write anything, Nova can search this later…"
          className="h-[300px] resize-none border-transparent bg-transparent text-sm leading-relaxed text-ink/90 focus:border-transparent focus:ring-0"
        />
        <div className="mt-3">
          <Label>Tags</Label>
          <Input value={tags} onChange={(e) => setTags(e.target.value)} onBlur={save} placeholder="exam-prep, application…" />
        </div>
      </div>
      <div className="border-t border-white/[0.05] px-4 py-2.5 text-right font-mono text-[9px] uppercase tracking-wider text-ink-faint">
        Saved to memory · {relativeTime(note.updatedAt)}
      </div>
    </motion.div>
  );
}
