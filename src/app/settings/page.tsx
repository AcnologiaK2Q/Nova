"use client";

import { useState } from "react";
import { AudioLines, Brain, CheckCircle2, Download, Eraser, Plug, RefreshCw, ShieldCheck, Volume2, XCircle } from "lucide-react";
import { providerOrder, useNova } from "@/lib/store";
import type { AiProviderId } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Badge, Button, Card, Input, Label, Select, Switch } from "@/components/ui";

const PROVIDERS: Record<AiProviderId, { name: string; desc: string; model: string; keyLabel: string; baseURL?: string }> = {
  local: {
    name: "Local Heuristic Engine",
    desc: "Built in reasoning that works offline with zero keys. Great for instant commands.",
    model: "",
    keyLabel: "None needed",
  },
  anthropic: {
    name: "Claude (Anthropic)",
    desc: "Anthropic's Claude models via the Messages API.",
    model: "claude-sonnet-4-5",
    keyLabel: "ANTHROPIC_API_KEY",
  },
  deepseek: {
    name: "DeepSeek",
    desc: "DeepSeek chat models over an OpenAI compatible endpoint.",
    model: "deepseek-chat",
    keyLabel: "DEEPSEEK_API_KEY",
  },
  openai: {
    name: "OpenAI",
    desc: "GPT models via the OpenAI API.",
    model: "gpt-4o-mini",
    keyLabel: "OPENAI_API_KEY",
  },
  openrouter: {
    name: "OpenRouter",
    desc: "One key, hundreds of models (Claude, GPT, Gemini, Llama…).",
    model: "anthropic/claude-3.5-sonnet",
    keyLabel: "OPENROUTER_API_KEY",
  },
  ollama: {
    name: "Ollama (local)",
    desc: "Run open models on your own machine, fully private.",
    model: "llama3.1",
    keyLabel: "No key, local server",
    baseURL: "http://localhost:11434/v1",
  },
};

export default function SettingsPage() {
  const settings = useNova((s) => s.settings);
  const [provider, setProvider] = useState<AiProviderId>(settings.ai.provider);
  const [model, setModel] = useState(settings.ai.model);
  const [apiKey, setApiKey] = useState(settings.ai.apiKey);
  const [baseURL, setBaseURL] = useState(settings.ai.baseURL);
  const [sttApiKey, setSttApiKey] = useState(settings.stt?.apiKey ?? "");
  const [sttBaseURL, setSttBaseURL] = useState(settings.stt?.baseURL ?? "https://api.openai.com/v1");
  const [sttModel, setSttModel] = useState(settings.stt?.model ?? "whisper-1");
  const [sttEngine, setSttEngine] = useState<"auto" | "cloud" | "local">(settings.stt?.engine ?? "auto");
  const [savedStt, setSavedStt] = useState(false);
  const [testState, setTestState] = useState<"idle" | "testing" | "ok" | "fail">("idle");
  const [testMsg, setTestMsg] = useState("");
  const [saved, setSaved] = useState(false);

  const meta = PROVIDERS[provider];

  const save = () => {
    useNova.getState().setSettings({
      ai: { provider, model: provider === "local" ? "" : model.trim() || meta.model, apiKey: apiKey.trim(), baseURL: provider === "ollama" ? baseURL.trim() || meta.baseURL! : baseURL.trim() },
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  };

  const saveStt = () => {
    useNova.getState().setSettings({
      stt: {
        apiKey: sttApiKey.trim(),
        baseURL: sttBaseURL.trim() || "https://api.openai.com/v1",
        model: sttModel.trim() || "whisper-1",
        engine: sttEngine,
      },
    });
    setSavedStt(true);
    setTimeout(() => setSavedStt(false), 1800);
  };

  const test = async () => {
    setTestState("testing");
    setTestMsg("");
    try {
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input: "Reply with exactly: connection OK",
          settings: { provider, model: model || meta.model, apiKey, baseURL: baseURL || meta.baseURL },
        }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        setTestState("fail");
        setTestMsg(data.error ?? `HTTP ${res.status}`);
      } else {
        setTestState("ok");
        setTestMsg(data.text || "Connected. The model responded.");
      }
    } catch (err) {
      setTestState("fail");
      setTestMsg(err instanceof Error ? err.message : "Request failed");
    }
  };

  const exportData = () => {
    const s = useNova.getState();
    const payload = {
      exportedAt: new Date().toISOString(),
      tasks: s.tasks,
      events: s.events,
      projects: s.projects,
      notes: s.notes,
      activity: s.activity,
      sessions: s.sessions,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nova-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-[820px] px-4 py-5 sm:px-6">
      <div className="mb-4">
        <h1 className="font-display text-xl font-bold tracking-wide text-ink">Settings</h1>
        <p className="mt-0.5 text-xs text-ink-faint">AI provider, voice, and data.</p>
      </div>

      {/* AI provider */}
      <Card className="mb-4 p-5">
        <div className="mb-4 flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Brain className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-display text-sm font-semibold text-ink">AI Provider</h2>
            <p className="text-[11px] text-ink-faint">Nova talks to any model through one abstraction, so you can swap without rewriting.</p>
          </div>
          <div className="ml-auto">
            <Badge tone={settings.ai.provider === "local" ? "cyan" : "emerald"}>
              <Plug className="h-2.5 w-2.5" /> {settings.ai.provider === "local" ? "Local engine" : "Remote model"}
            </Badge>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {providerOrder.map((p) => (
            <button
              key={p}
              onClick={() => setProvider(p)}
              className={cn(
                "rounded-xl border p-3.5 text-left transition-all",
                provider === p
                  ? "border-primary/40 bg-primary/[0.06] shadow-[0_0_24px_-10px_rgba(34,211,238,0.5)]"
                  : "border-white/[0.06] bg-white/[0.015] hover:border-white/15",
              )}
            >
              <div className="flex items-center gap-2">
                <span className={cn("h-2 w-2 rounded-full", provider === p ? "bg-primary shadow-[0_0_8px_rgba(34,211,238,0.9)]" : "bg-white/20")} />
                <span className="text-[13px] font-semibold text-ink">{PROVIDERS[p].name}</span>
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-ink-faint">{PROVIDERS[p].desc}</p>
            </button>
          ))}
        </div>

        {provider !== "local" && (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label>Model</Label>
              <Input value={model} onChange={(e) => setModel(e.target.value)} placeholder={meta.model} />
            </div>
            <div>
              <Label>{meta.keyLabel} (stored locally)</Label>
              <Input type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="sk-…" autoComplete="off" />
            </div>
            {(provider === "ollama" || baseURL) && (
              <div className="sm:col-span-2">
                <Label>Base URL</Label>
                <Input value={baseURL} onChange={(e) => setBaseURL(e.target.value)} placeholder={meta.baseURL} />
              </div>
            )}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button variant="primary" size="sm" onClick={save}>
            <ShieldCheck className="h-3.5 w-3.5" /> {saved ? "Saved ✓" : "Save provider"}
          </Button>
          {provider !== "local" && (
            <Button variant="outline" size="sm" onClick={test} disabled={testState === "testing"}>
              {testState === "testing" ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Plug className="h-3.5 w-3.5" />}
              Test connection
            </Button>
          )}
          {testState === "ok" && (
            <span className="flex items-center gap-1.5 text-xs text-emerald">
              <CheckCircle2 className="h-3.5 w-3.5" /> {testMsg}
            </span>
          )}
          {testState === "fail" && (
            <span className="flex max-w-full items-center gap-1.5 text-xs text-rose">
              <XCircle className="h-3.5 w-3.5 shrink-0" /> {testMsg}
            </span>
          )}
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-ink-faint">
          Keys are saved in your browser's local storage and sent only to your chosen provider (or used via server env
          vars when the field is empty). The local engine is the default, so everything works without any keys.
        </p>
      </Card>

      {/* voice */}
      <Card className="mb-4 p-5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet/10 text-violet">
            <Volume2 className="h-4 w-4" />
          </span>
          <div className="flex-1">
            <h2 className="font-display text-sm font-semibold text-ink">Voice Control</h2>
            <p className="text-[11px] text-ink-faint">Browser speech recognition (Web Speech). Swap in Deepgram or Whisper later without UI changes.</p>
          </div>
          <Switch
            checked={settings.voiceEnabled}
            onChange={(v) => useNova.getState().setSettings({ voiceEnabled: v })}
            label="Voice"
          />
        </div>
        <div className="mt-4 flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.015] p-3.5">
          <div className="mr-3">
            <div className="text-[13px] font-semibold text-ink">Spoken replies</div>
            <p className="mt-0.5 text-[11px] leading-relaxed text-ink-faint">
              Nova reads its answer out loud after every command, and the AI core lights up while it speaks.
            </p>
          </div>
          <Switch
            checked={settings.voiceReply !== false}
            onChange={(v) => useNova.getState().setSettings({ voiceReply: v })}
            label="Speak"
          />
        </div>
      </Card>

      {/* speech-to-text (browsers without Web Speech) */}
      <Card className="mb-4 p-5">
        <div className="mb-4 flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <AudioLines className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-display text-sm font-semibold text-ink">Speech-to-Text</h2>
            <p className="text-[11px] text-ink-faint">
              Voice for browsers without Web Speech (Firefox, Zen). Records audio and transcribes it via an
              OpenAI-compatible Whisper endpoint.
            </p>
          </div>
        </div>

        <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
          {(
            [
              { id: "auto" as const, label: "Auto", hint: "Cloud if key, else local" },
              { id: "cloud" as const, label: "Cloud", hint: "Whisper API" },
              { id: "local" as const, label: "Local", hint: "Keyless, private" },
            ]
          ).map((e) => (
            <button
              key={e.id}
              onClick={() => setSttEngine(e.id)}
              className={cn(
                "rounded-xl border p-2.5 text-left transition-all",
                sttEngine === e.id
                  ? "border-primary/40 bg-primary/[0.06] shadow-[0_0_18px_-8px_rgba(34,211,238,0.5)]"
                  : "border-white/[0.06] bg-white/[0.015] hover:border-white/15",
              )}
            >
              <div className="text-[13px] font-semibold text-ink">{e.label}</div>
              <div className="mt-0.5 text-[10px] text-ink-faint">{e.hint}</div>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label>API key (stored locally, only needed for Cloud)</Label>
            <Input type="password" value={sttApiKey} onChange={(e) => setSttApiKey(e.target.value)} placeholder="sk-…" autoComplete="off" />
          </div>
          <div>
            <Label>Base URL</Label>
            <Input value={sttBaseURL} onChange={(e) => setSttBaseURL(e.target.value)} placeholder="https://api.openai.com/v1" />
          </div>
          <div>
            <Label>Model</Label>
            <Input value={sttModel} onChange={(e) => setSttModel(e.target.value)} placeholder="whisper-1" />
          </div>
        </div>

        <div className="mt-4">
          <Button variant="primary" size="sm" onClick={saveStt}>
            <ShieldCheck className="h-3.5 w-3.5" /> {savedStt ? "Saved ✓" : "Save speech-to-text"}
          </Button>
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-ink-faint">
          <span className="font-medium text-emerald">Local mode needs no key</span>. Whisper runs in your browser and
          audio never leaves the device (the model downloads once on first use). Cloud mode works with OpenAI
          (whisper-1, gpt-4o-transcribe), Groq (whisper-large-v3), Together and DeepInfra, all OpenAI-compatible, or
          the OPENAI_API_KEY server env var. In Chrome and Edge, voice uses the built-in Web Speech engine
          automatically.
        </p>
      </Card>

      {/* data */}
      <Card className="p-5">
        <div className="mb-3 flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber/10 text-amber">
            <Download className="h-4 w-4" />
          </span>
          <h2 className="font-display text-sm font-semibold text-ink">Data</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={exportData}>
            <Download className="h-3.5 w-3.5" /> Export JSON
          </Button>
          <Button variant="outline" size="sm" onClick={() => useNova.getState().resetDemo()}>
            <RefreshCw className="h-3.5 w-3.5" /> Reset demo data
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={() => {
              if (confirm("Delete ALL tasks, events, projects, notes, memory and activity? This cannot be undone.")) {
                useNova.getState().clearAll();
              }
            }}
          >
            <Eraser className="h-3.5 w-3.5" /> Clear everything
          </Button>
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-ink-faint">
          Everything lives in your browser (localStorage): instant, private, offline. A Supabase/Postgres adapter can
          replace the store without touching the UI or the tool layer.
        </p>
      </Card>

      <div className="mt-5 text-center font-mono text-[10px] uppercase tracking-[0.3em] text-ink-faint">
        Nova v0.1 · Next.js + TypeScript + Tailwind + AI SDK
      </div>
    </div>
  );
}
