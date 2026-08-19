export type Priority = "low" | "medium" | "high";
export type TaskStatus = "todo" | "in_progress" | "done";

export interface Task {
  id: string;
  title: string;
  description?: string;
  priority: Priority;
  status: TaskStatus;
  dueAt: string | null;
  projectId: string | null;
  tags: string[];
  createdAt: string;
  completedAt: string | null;
}

export type EventKind = "event" | "focus" | "study" | "exam" | "gym" | "meeting";

export interface CalendarEvent {
  id: string;
  title: string;
  start: string;
  end: string;
  description?: string;
  projectId?: string | null;
  tags: string[];
  kind: EventKind;
}

export interface Project {
  id: string;
  name: string;
  color: string;
  description?: string;
  createdAt: string;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export type ActivityKind =
  | "task"
  | "calendar"
  | "project"
  | "note"
  | "system"
  | "agent"
  | "focus"
  | "success";

export interface ActivityEntry {
  id: string;
  kind: ActivityKind;
  message: string;
  detail?: string;
  at: string;
}

export interface SessionTurn {
  id: string;
  input: string;
  output: string;
  toolCalls: { name: string; summary: string }[];
  at: string;
  durationMs: number;
}

export type InsightAction = "plan" | "optimize" | "dismiss";

export interface Insight {
  id: string;
  icon: ActivityKind;
  title: string;
  detail: string;
  actions: InsightAction[];
  createdAt: string;
}

export type AiProviderId =
  | "local"
  | "openai"
  | "deepseek"
  | "anthropic"
  | "openrouter"
  | "ollama";

export interface AiSettings {
  provider: AiProviderId;
  model: string;
  apiKey: string;
  baseURL: string;
}

/** Speech-to-text for browsers without Web Speech (Firefox/Zen, etc.). */
export type SttEngine = "auto" | "cloud" | "local";

export interface SttSettings {
  apiKey: string;
  /** OpenAI-compatible transcription endpoint, e.g. https://api.openai.com/v1 */
  baseURL: string;
  model: string;
  /** auto: cloud when a key is set, else in-browser Whisper (keyless) */
  engine: SttEngine;
}

export interface AppSettings {
  ai: AiSettings;
  stt: SttSettings;
  sidebarCollapsed: boolean;
  voiceEnabled: boolean;
  /** Nova reads its reply out loud after each command. */
  voiceReply: boolean;
}
