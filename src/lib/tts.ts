"use client";

/**
 * Speech OUTPUT abstraction (text-to-speech).
 * Mirrors `speech.ts` (input): a pluggable provider so a premium TTS
 * service (ElevenLabs / OpenAI / Cartesia) can be swapped in later
 * without touching the UI.
 */

export interface SpeechOutput {
  readonly supported: boolean;
  readonly name: string;
  speak(text: string, onEnd?: () => void): void;
  stop(): void;
}

/** Glyphs and markup that read badly out loud. */
export function speakable(text: string): string {
  return text
    .replace(/\*\*/g, "")
    .replace(/[✓✔]/g, "done. ")
    .replace(/[✗✘]/g, "not done. ")
    .replace(/·/g, ", ")
    .replace(/[→➜]/g, " to ")
    .replace(/[—–]/g, ", ")
    .replace(/\s+/g, " ")
    .trim();
}

class BrowserSpeechOutput implements SpeechOutput {
  readonly supported: boolean;
  readonly name = "Web Speech";

  constructor() {
    this.supported = typeof window !== "undefined" && "speechSynthesis" in window;
    if (this.supported) {
      // warm the voice list (it loads async on most browsers)
      window.speechSynthesis.getVoices();
      window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
    }
  }

  speak(text: string, onEnd?: () => void) {
    if (!this.supported || !text.trim()) return;
    const synth = window.speechSynthesis;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(speakable(text));
    const voices = synth
      .getVoices()
      .filter((v) => v.lang.toLowerCase().startsWith("en"));
    u.voice =
      voices.find((v) => /samantha|aria|jenny|zira|female|natural|premium/i.test(v.name)) ??
      voices[0] ??
      null;
    u.rate = 1.05;
    u.pitch = 1;
    if (onEnd) {
      u.onend = () => onEnd();
      u.onerror = () => onEnd();
    }
    synth.speak(u);
  }

  stop() {
    if (this.supported) window.speechSynthesis.cancel();
  }
}

class NoopSpeechOutput implements SpeechOutput {
  readonly supported = false;
  readonly name = "Unavailable";
  speak() {
    /* noop */
  }
  stop() {
    /* noop */
  }
}

export const speechOutput: SpeechOutput =
  typeof window !== "undefined" && "speechSynthesis" in window
    ? new BrowserSpeechOutput()
    : new NoopSpeechOutput();
