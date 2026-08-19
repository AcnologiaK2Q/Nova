"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUp, Mic, MicOff, Sparkles, Volume2, VolumeX, X } from "lucide-react";
import { runNova } from "@/lib/agent";
import { onCommand, useDialog as useDialogStore, useNovaStatus } from "@/lib/nova";
import { speechService } from "@/lib/speech";
import { speechOutput } from "@/lib/tts";
import { useNova } from "@/lib/store";
import { cn, modKey } from "@/lib/utils";
import { Kbd } from "@/components/ui";
import type { ChatMessage } from "@/lib/nova";

const fmtClock = (t: number) =>
  new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

export function CommandBar() {
  const [expanded, setExpanded] = useState(false);
  const [value, setValue] = useState("");
  const [listening, setListening] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [transcribeStatus, setTranscribeStatus] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const transcriptRef = useRef<HTMLDivElement>(null);
  const { phase, actionLabel, conversation, speaking, set, pushMessage } = useNovaStatus();
  const voiceEnabled = useNova((s) => s.settings.voiceEnabled);
  const voiceReply = useNova((s) => s.settings.voiceReply);
  const busy = phase === "thinking" || phase === "acting" || phase === "listening";
  const toggleMicRef = useRef<() => void>(() => {});
  const stoppedRef = useRef(false);

  /* auto-scroll the transcript to the newest exchange */
  useEffect(() => {
    const el = transcriptRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [conversation.length, speaking]);

  /* subscribe to the global command bus (quick actions, palette) */
  useEffect(() => {
    return onCommand((cmd, opts) => {
      if (cmd === "nova:new-task") {
        useNova.getState().pushActivity("system", "Opening new task dialog");
        set({ phase: "idle", speaking: false });
        speechOutput.stop();
        setExpanded(false);
        useDialogStore.getState().open("task");
        return;
      }
      if (cmd === "nova:new-event") {
        set({ phase: "idle", speaking: false });
        speechOutput.stop();
        setExpanded(false);
        useDialogStore.getState().open("event");
        return;
      }
      if (cmd === "nova:voice") {
        toggleMicRef.current?.();
        return;
      }
      if (cmd === "nova:focus-bar") {
        set({ phase: "idle", speaking: false });
        setExpanded(true);
        return;
      }
      if (!opts?.silent) {
        setExpanded(true);
      }
      setValue("");
      run(cmd);
    });
  }, []);

  const stopSpeaking = useCallback(() => {
    speechOutput.stop();
    set({ speaking: false });
  }, [set]);

  const speakReply = useCallback(
    (text: string) => {
      if (voiceReply === false || !speechOutput.supported) return;
      set({ speaking: true });
      speechOutput.speak(text, () => set({ speaking: false }));
    },
    [voiceReply, set],
  );

  const run = useCallback(
    async (text: string) => {
      if (!text.trim() || busy) return;
      stopSpeaking();
      setValue("");
      set({ phase: "thinking" });
      let run;
      try {
        run = await runNova(text, {
          callbacks: {
            onThinking: () => set({ phase: "thinking" }),
            onActing: (label) => set({ phase: "acting", actionLabel: label }),
          },
        });
      } catch (err) {
        run = {
          provider: "local" as const,
          toolCalls: [],
          response: `Something went wrong while processing that. ${err instanceof Error ? err.message : "unknown error"}. Want to try rephrasing?`,
        };
      }
      pushMessage("user", text.trim());
      pushMessage("nova", run.response);
      set({ phase: "done", actionLabel: undefined, lastResponse: run.response, lastResponseAt: Date.now() });
      speakReply(run.response);
      setTimeout(() => set({ phase: "idle" }), 2600);
    },
    [busy, pushMessage, set, speakReply, stopSpeaking],
  );

  const submit = () => {
    if (!value.trim() || busy) return;
    run(value);
  };

  const toggleMic = useCallback(() => {
    if (busy && !listening) return;
    if (listening) {
      stoppedRef.current = true;
      speechService.stop();
      return;
    }
    if (!speechService.supported) {
      setMicError("Speech recognition isn't supported in this browser.");
      setTimeout(() => setMicError(null), 4000);
      return;
    }
    stopSpeaking();
    setMicError(null);
    setExpanded(true);
    setValue("");
    stoppedRef.current = false;
    set({ phase: "listening" });
    setListening(true);
    setTranscribeStatus(null);
    let gotTranscript = false;
    let sawError = false;
    speechService.start({
      onStatus: (s) => setTranscribeStatus(s || null),
      onTranscript: (text, isFinal) => {
        gotTranscript = true;
        setValue(text);
        if (isFinal) {
          setListening(false);
          speechService.stop();
          run(text);
        }
      },
      onEnd: () => {
        setListening(false);
        setTranscribeStatus(null);
        set({ phase: "idle" });
        if (!gotTranscript && !sawError) {
          const wasStopped = stoppedRef.current;
          stoppedRef.current = false;
          setValue("");
          // nothing transcribed → tell the user instead of silently reverting
          if (!wasStopped) {
            setMicError("No speech detected. Tap the mic and try again.");
            setTimeout(() => setMicError(null), 3500);
          }
        }
      },
      onError: (msg) => {
        sawError = true;
        stoppedRef.current = false;
        setListening(false);
        setTranscribeStatus(null);
        set({ phase: "idle" });
        setMicError(
          /not-allowed|denied|permission/i.test(msg)
            ? "Microphone access denied. Allow it in your browser and try again."
            : msg,
        );
        setTimeout(() => setMicError(null), 4000);
      },
    });
  }, [busy, listening, run, set, stopSpeaking]);

  toggleMicRef.current = toggleMic;

  /* keyboard */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && expanded) {
        setExpanded(false);
        speechService.cancel();
        stopSpeaking();
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        toggleMic();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expanded, toggleMic, stopSpeaking]);

  useEffect(() => {
    if (expanded) inputRef.current?.focus();
  }, [expanded]);

  const statusLine = listening
    ? speechService.pushToTalk
      ? "Listening… tap the mic again when you're done"
      : "Listening… speak now"
    : micError
      ? micError
      : transcribeStatus
        ? transcribeStatus
        : phase === "thinking"
        ? "Thinking…"
        : phase === "acting"
          ? actionLabel ?? "Working…"
          : phase === "done"
            ? "Done."
            : speaking
              ? "Speaking…"
              : "Tell Nova what you need. Try “Plan my day”";

  const renderMessage = (m: ChatMessage) =>
    m.role === "user" ? (
      <div key={m.id} className="flex justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-br-md border border-white/[0.08] bg-white/[0.04] px-3.5 py-2">
          <div className="mb-0.5 text-[9px] font-semibold uppercase tracking-wider text-ink-faint">You · {fmtClock(m.at)}</div>
          <p className="whitespace-pre-line text-[13px] leading-relaxed text-ink">{m.text}</p>
        </div>
      </div>
    ) : (
      <div key={m.id} className="flex items-start gap-2.5">
        <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
          <Sparkles className="h-3 w-3" />
        </div>
        <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md border border-primary/15 bg-[#0d1424]/90 px-3.5 py-2">
          <div className="mb-0.5 flex items-center gap-2 text-[9px] font-semibold uppercase tracking-wider text-primary">
            Nova · {fmtClock(m.at)}
            {speaking && m.id === conversation[conversation.length - 1]?.id && (
              <span className="flex items-center gap-[2px]">
                {[0, 1, 2].map((i) => (
                  <motion.span
                    key={i}
                    className="h-[3px] w-[3px] rounded-full bg-primary"
                    animate={{ opacity: [0.25, 1, 0.25], scale: [0.8, 1.2, 0.8] }}
                    transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.16 }}
                  />
                ))}
              </span>
            )}
          </div>
          <p className="whitespace-pre-line text-[13px] leading-relaxed text-ink">{m.text}</p>
        </div>
        {speechOutput.supported && (
          <button
            onClick={() =>
              speaking && m.id === conversation[conversation.length - 1]?.id ? stopSpeaking() : speakReply(m.text)
            }
            title={
              speaking && m.id === conversation[conversation.length - 1]?.id ? "Stop speaking" : "Speak this reply"
            }
            className="mt-1 shrink-0 rounded-lg p-1.5 text-ink-faint transition-colors hover:bg-white/5 hover:text-ink"
          >
            {speaking && m.id === conversation[conversation.length - 1]?.id ? (
              <VolumeX className="h-3.5 w-3.5" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" />
            )}
          </button>
        )}
      </div>
    );

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col items-center px-4 pb-4">
      {/* transcript */}
      <AnimatePresence mode="wait">
        {conversation.length > 0 && (
          <motion.div
            key="transcript"
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 380, damping: 30 }}
            className="pointer-events-auto mb-3 w-full max-w-2xl overflow-hidden rounded-2xl border border-primary/20 bg-[#0a0f1c]/90 shadow-[0_0_40px_-12px_rgba(34,211,238,0.35)] backdrop-blur-xl"
          >
            <div className="flex items-center gap-2 border-b border-white/[0.06] px-4 py-2">
              <div className="flex items-center gap-1.5">
                <Sparkles className="h-3 w-3 text-primary" />
                <span className="status-kicker text-[9px] font-semibold text-primary">NOVA · SESSION</span>
              </div>
              <span className="ml-1 text-[10px] text-ink-faint">
                {conversation.filter((m) => m.role === "nova").length} reply
                {conversation.filter((m) => m.role === "nova").length === 1 ? "" : "ies"}
              </span>
              <div className="ml-auto flex items-center gap-1">
                {speechOutput.supported && voiceReply !== false && (
                  <button
                    onClick={() => (speaking ? stopSpeaking() : speakReply(conversation[conversation.length - 1]?.text ?? ""))}
                    title={speaking ? "Stop speaking" : "Speak last reply"}
                    className={cn(
                      "flex h-6 w-6 items-center justify-center rounded-md transition-colors hover:bg-white/5",
                      speaking ? "text-primary" : "text-ink-faint hover:text-ink",
                    )}
                  >
                    {speaking ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
                  </button>
                )}
                <button
                  onClick={() => {
                    stopSpeaking();
                    useNovaStatus.getState().clearConversation();
                  }}
                  title="Clear transcript"
                  className="rounded-md p-1 text-ink-faint transition-colors hover:bg-white/5 hover:text-ink"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            </div>
            <div ref={transcriptRef} className="max-h-[38vh] space-y-2.5 overflow-y-auto px-4 py-3">
              {conversation.map(renderMessage)}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* bar */}
      <motion.div
        animate={{ width: expanded ? "min(640px, 100%)" : "min(420px, 100%)" }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
        className={cn(
          "pointer-events-auto w-full rounded-2xl border bg-[#0a0f1c]/85 backdrop-blur-xl transition-colors",
          listening
            ? "border-primary/60 shadow-[0_0_44px_-10px_rgba(34,211,238,0.65)]"
            : speaking
              ? "border-primary/30 shadow-[0_0_34px_-12px_rgba(34,211,238,0.45)]"
              : "border-white/10 shadow-[0_8px_40px_-12px_rgba(0,0,0,0.7)]",
          phase === "acting" || phase === "thinking" ? "border-primary/40" : "",
        )}
      >
        {expanded ? (
          <div className="p-2">
            <div className="flex items-center gap-2">
              <button
                onClick={toggleMic}
                title={
                  listening
                    ? "Stop listening"
                    : voiceEnabled
                      ? `Talk to Nova (${modKey()}J)`
                      : "Voice is disabled in settings"
                }
                disabled={!voiceEnabled || phase === "thinking" || phase === "acting"}
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-all",
                  listening
                    ? "bg-primary text-[#04141b] shadow-[0_0_20px_-4px_rgba(34,211,238,0.9)]"
                    : "text-ink-dim hover:bg-white/5 hover:text-ink",
                  !voiceEnabled && "opacity-40",
                )}
              >
                {listening ? <Mic className="h-4 w-4 animate-pulse" /> : <MicOff className="h-4 w-4" />}
              </button>
              <input
                ref={inputRef}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") submit();
                  if (e.key === "Escape") setExpanded(false);
                }}
                placeholder={listening ? "Listening…" : "Tell Nova what to do…"}
                className="h-9 flex-1 bg-transparent text-sm text-ink placeholder:text-ink-faint"
              />
              <button
                onClick={submit}
                disabled={!value.trim() || busy}
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-all",
                  value.trim() && !busy
                    ? "bg-primary text-[#04141b] shadow-[0_0_18px_-4px_rgba(34,211,238,0.8)] hover:bg-primary-soft"
                    : "bg-white/5 text-ink-faint",
                )}
              >
                <ArrowUp className="h-4 w-4" />
              </button>
            </div>
            <div className="flex items-center justify-between px-1.5 pt-1.5 pb-0.5">
              <div className="flex items-center gap-2 text-[11px] text-ink-faint">
                <span className={cn(listening && "font-medium text-primary")}>{statusLine}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="hidden items-center gap-1 text-[10px] text-ink-faint sm:flex">
                  <Kbd>Enter</Kbd> send
                </span>
                <button onClick={() => setExpanded(false)} className="text-[10px] text-ink-faint transition-colors hover:text-ink">
                  Esc
                </button>
              </div>
            </div>
          </div>
        ) : (
          <button
            onClick={() => setExpanded(true)}
            className="group flex w-full items-center gap-3 px-4 py-3"
          >
            <motion.span
              animate={listening || speaking ? { scale: [1, 1.25, 1] } : {}}
              transition={{ duration: 1.1, repeat: Infinity }}
              className={cn(
                "flex h-7 w-7 items-center justify-center rounded-full transition-colors",
                "bg-primary/15 text-primary group-hover:bg-primary/25",
              )}
            >
              {speaking ? <Volume2 className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
            </motion.span>
            <span className="flex-1 text-left">
              <span className="block font-display text-sm font-semibold tracking-wide text-ink">
                {speaking ? "NOVA IS SPEAKING" : "TALK TO NOVA"}
              </span>
              <span className="block text-[11px] text-ink-faint">
                {listening ? "I am listening…" : speaking ? "Tap to interrupt" : `Voice command · ${modKey()}J`}
              </span>
            </span>
            <span className="hidden items-center gap-1 sm:flex">
              <Kbd>{modKey()}</Kbd>
              <Kbd>K</Kbd>
            </span>
          </button>
        )}
      </motion.div>
    </div>
  );
}
