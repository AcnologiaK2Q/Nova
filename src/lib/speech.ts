"use client";

import { useNova } from "@/lib/store";

/**
 * Speech abstraction layer (input / speech-to-text).
 * Two providers share one interface:
 *  - BrowserSpeechService: native Web Speech API (Chrome, Edge, Safari).
 *  - MediaRecorderSpeechService: records audio and transcribes via
 *    /api/transcribe (OpenAI-compatible Whisper). Used in browsers without
 *    Web Speech (Firefox / Zen), so voice works everywhere.
 * A premium STT provider (Deepgram, Whisper, AssemblyAI) can be swapped in
 * without touching the UI.
 */
export interface SpeechService {
  readonly supported: boolean;
  readonly name: string;
  /** true when the user must tap the mic again to stop recording */
  readonly pushToTalk: boolean;
  isListening(): boolean;
  start(opts: {
    onTranscript(text: string, isFinal: boolean): void;
    onEnd(): void;
    onError?(message: string): void;
    onStatus?(status: string): void;
  }): void;
  stop(): void;
  cancel(): void;
}

type RecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: unknown) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
};

class BrowserSpeechService implements SpeechService {
  readonly name = "Web Speech";
  readonly pushToTalk = false;
  private rec: RecognitionLike | null = null;
  private listening = false;
  private handlers: { onEnd(): void; onError?(m: string): void } | null = null;

  constructor() {
    this.supported = true;
  }

  readonly supported: boolean;

  private create(): RecognitionLike | null {
    if (typeof window === "undefined") return null;
    const w = window as unknown as Record<string, unknown>;
    const SR = w.SpeechRecognition as (new () => RecognitionLike) | undefined;
    const WSR = w.webkitSpeechRecognition as (new () => RecognitionLike) | undefined;
    const Ctor = SR ?? WSR;
    if (!Ctor) return null;
    const r = new Ctor();
    r.lang = "en-US";
    r.continuous = false;
    r.interimResults = true;
    r.maxAlternatives = 1;
    return r;
  }

  isListening() {
    return this.listening;
  }

  start(opts: { onTranscript(text: string, isFinal: boolean): void; onEnd(): void; onError?(message: string): void; onStatus?(status: string): void }) {
    if (this.listening) return;
    const rec = this.create();
    if (!rec) {
      opts.onError?.("Speech recognition isn't supported in this browser.");
      return;
    }
    this.rec = rec;
    this.handlers = { onEnd: opts.onEnd, onError: opts.onError };
    this.listening = true;

    rec.onresult = (event: unknown) => {
      const e = event as { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> };
      let interim = "";
      let final = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        const text = res[0]?.transcript ?? "";
        if (res.isFinal) final += text;
        else interim += text;
      }
      if (final) opts.onTranscript(final, true);
      else if (interim) opts.onTranscript(interim, false);
    };
    rec.onerror = (ev) => {
      if (ev.error === "no-speech" || ev.error === "aborted") return;
      this.handlers?.onError?.(ev.error ?? "recognition error");
    };
    rec.onend = () => {
      this.listening = false;
      this.handlers?.onEnd();
    };

    try {
      rec.start();
    } catch {
      this.listening = false;
      this.handlers?.onError?.("Could not start the microphone.");
    }
  }

  stop() {
    try {
      this.rec?.stop();
    } catch {
      /* noop */
    }
  }

  cancel() {
    try {
      this.rec?.abort();
    } catch {
      /* noop */
    }
    this.listening = false;
  }
}

/* ------------------------------------------------------------------ */
/* MediaRecorder + cloud transcription (Firefox, Zen, ...)             */
/* ------------------------------------------------------------------ */

class MediaRecorderSpeechService implements SpeechService {
  readonly name = "Whisper (cloud)";
  readonly pushToTalk = true;
  readonly supported: boolean;

  private mediaRecorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private chunks: Blob[] = [];
  private listening = false;
  private transcribing = false;
  private handlers: {
    onTranscript(text: string, isFinal: boolean): void;
    onEnd(): void;
    onError?(m: string): void;
    onStatus?(s: string): void;
  } | null = null;
  private capTimer: number | null = null;

  constructor() {
    this.supported =
      typeof window !== "undefined" &&
      typeof MediaRecorder !== "undefined" &&
      typeof navigator !== "undefined" &&
      typeof navigator.mediaDevices?.getUserMedia === "function";
  }

  isListening() {
    return this.listening;
  }

  start(opts: { onTranscript(text: string, isFinal: boolean): void; onEnd(): void; onError?(message: string): void; onStatus?(status: string): void }) {
    if (this.listening || this.transcribing) return;
    this.chunks = [];
    this.handlers = { onTranscript: opts.onTranscript, onEnd: opts.onEnd, onError: opts.onError, onStatus: opts.onStatus };

    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((stream) => {
        if (!this.handlers) return;
        let rec: MediaRecorder;
        try {
          rec = new MediaRecorder(stream);
        } catch {
          this.handlers.onError?.("Recording is not supported in this browser.");
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        this.mediaRecorder = rec;
        this.stream = stream;
        this.listening = true;

        rec.ondataavailable = (e) => {
          if (e.data.size > 0) this.chunks.push(e.data);
        };
        rec.onerror = () => {
          this.cleanup();
          this.handlers?.onError?.("Recording failed. Try again.");
        };
        rec.onstop = () => {
          this.listening = false;
          void this.finish();
        };
        rec.start(250);

        // safety cap so a forgotten recording can't run forever
        this.capTimer = window.setTimeout(() => this.stop(), 30000);
      })
      .catch(() => {
        this.handlers?.onError?.("Microphone access denied. Allow it in your browser and try again.");
      });
  }

  private async finish() {
    const handlers = this.handlers;
    if (!handlers) return;
    const blob = new Blob(this.chunks, { type: this.mediaRecorder?.mimeType || "audio/webm" });
    this.cleanup();
    if (blob.size === 0) {
      handlers.onError?.("No speech detected. Tap the mic and try again.");
      return;
    }

    this.transcribing = true;
    try {
      const stt = useNova.getState().settings.stt ?? {
        apiKey: "",
        baseURL: "https://api.openai.com/v1",
        model: "whisper-1",
        engine: "auto",
      };
      const engine = stt.engine ?? "auto";
      const useCloud = engine === "cloud" || (engine === "auto" && !!stt.apiKey);

      let text: string;
      if (useCloud) {
        handlers.onStatus?.("Transcribing…");
        const body = new FormData();
        body.append("audio", blob, "audio.webm");
        body.append("settings", JSON.stringify({ apiKey: stt.apiKey, baseURL: stt.baseURL, model: stt.model }));

        const res = await fetch("/api/transcribe", { method: "POST", body });
        const data = (await res.json().catch(() => ({}))) as { text?: string; error?: string };
        if (!res.ok) throw new Error(data.error ?? `Transcription failed (${res.status}).`);
        text = (data.text ?? "").trim();
      } else {
        const { localTranscribe } = await import("@/lib/local-stt");
        text = await localTranscribe(blob, (s) => handlers.onStatus?.(s));
      }
      if (!text) throw new Error("No speech was heard. Try again and speak a little louder.");

      // the UI treats this exactly like a final Web Speech result
      handlers.onTranscript(text, true);
    } catch (err) {
      handlers.onError?.(err instanceof Error ? err.message : "Transcription failed.");
    } finally {
      this.transcribing = false;
      handlers.onStatus?.("");
      handlers.onEnd();
    }
  }

  private cleanup() {
    if (this.capTimer !== null) {
      clearTimeout(this.capTimer);
      this.capTimer = null;
    }
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.mediaRecorder = null;
    this.chunks = [];
  }

  stop() {
    try {
      this.mediaRecorder?.stop();
    } catch {
      this.cleanup();
    }
  }

  cancel() {
    this.cleanup();
    this.listening = false;
    this.transcribing = false;
    this.handlers?.onEnd();
  }
}

class NoopSpeechService implements SpeechService {
  readonly supported = false;
  readonly name = "Unavailable";
  readonly pushToTalk = false;
  isListening() {
    return false;
  }
  start() {
    /* noop */
  }
  stop() {
    /* noop */
  }
  cancel() {
    /* noop */
  }
}

function pickService(): SpeechService {
  if (typeof window === "undefined") return new NoopSpeechService();
  if ("SpeechRecognition" in window || "webkitSpeechRecognition" in window) {
    return new BrowserSpeechService();
  }
  if (
    typeof MediaRecorder !== "undefined" &&
    typeof navigator !== "undefined" &&
    typeof navigator.mediaDevices?.getUserMedia === "function"
  ) {
    return new MediaRecorderSpeechService();
  }
  return new NoopSpeechService();
}

export const speechService: SpeechService = pickService();
