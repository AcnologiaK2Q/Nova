"use client";

import { create } from "zustand";
import { uid } from "@/lib/utils";

export type NovaPhase = "idle" | "listening" | "thinking" | "acting" | "done" | "speaking";

export interface ChatMessage {
  id: string;
  role: "user" | "nova";
  text: string;
  at: number;
}

export interface NovaStatus {
  phase: NovaPhase;
  actionLabel?: string;
  lastResponse?: string;
  lastResponseAt?: number;
  conversation: ChatMessage[];
  speaking: boolean;
  set(patch: Partial<Omit<NovaStatus, "set">>): void;
  pushMessage(role: ChatMessage["role"], text: string): void;
  clearConversation(): void;
}

export const useNovaStatus = create<NovaStatus>((set) => ({
  phase: "idle",
  speaking: false,
  conversation: [],
  set: (patch) => set(patch),
  pushMessage: (role, text) =>
    set((s) => ({
      conversation: [...s.conversation, { id: uid("m"), role, text, at: Date.now() }].slice(-80),
    })),
  clearConversation: () => set({ conversation: [] }),
}));

/* quick-action dialogs (task / event) opened from anywhere */
export type DialogKind = "task" | "event" | null;

export const useDialog = create<{
  kind: DialogKind;
  preset?: Record<string, unknown>;
  open(kind: Exclude<DialogKind, null>, preset?: Record<string, unknown>): void;
  close(): void;
}>((set) => ({
  kind: null,
  open: (kind, preset) => set({ kind, preset }),
  close: () => set({ kind: null, preset: undefined }),
}));

/* command bus: lets any component tell the command bar to run something */
type Listener = (cmd: string, opts?: { silent?: boolean }) => void;
const listeners = new Set<Listener>();

export function publishCommand(cmd: string, opts?: { silent?: boolean }) {
  listeners.forEach((l) => l(cmd, opts));
}

export function onCommand(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
