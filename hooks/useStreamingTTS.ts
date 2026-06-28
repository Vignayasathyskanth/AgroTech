"use client";

import { useCallback, useRef } from "react";

interface StreamingTTSConfig {
  language: string;
  onAudioChunk?: (audioBase64: string) => void;
  onComplete?: () => void;
  onError?: (error: string) => void;
}

export function useStreamingTTS() {
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  const streamTTS = useCallback(
    async (text: string, config: StreamingTTSConfig) => {
      try {
        if (typeof window === "undefined" || !window.speechSynthesis) {
          throw new Error("Speech synthesis not supported in this browser");
        }

        // Cancel any ongoing speech
        window.speechSynthesis.cancel();

        // Remove markdown and thinking tags from the text to speak it naturally
        const cleanText = text
          .replace(/<think>[\s\S]*?<\/think>/gi, "") // remove thinking tags
          .replace(/\*\*([^*]+)\*\*/g, "$1")        // bold
          .replace(/\*([^*]+)\*/g, "$1")            // italics
          .replace(/#+\s+([^\n]+)/g, "$1")          // headers
          .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")  // links
          .trim();

        const utterance = new SpeechSynthesisUtterance(cleanText);
        utterance.lang = config.language || "en-IN";
        utterance.rate = 0.95; // Slightly slower for clarity

        // Find a matching browser voice for the selected language
        const voices = window.speechSynthesis.getVoices();
        const matchingVoice = voices.find((voice) => voice.lang.startsWith(config.language));
        if (matchingVoice) {
          utterance.voice = matchingVoice;
        }

        utterance.onend = () => {
          config.onComplete?.();
        };

        utterance.onerror = (e) => {
          console.error("SpeechSynthesis error:", e);
          config.onError?.(e.error || "Speech synthesis failed");
        };

        utteranceRef.current = utterance;
        window.speechSynthesis.speak(utterance);
      } catch (error) {
        console.error("Speech synthesis error:", error);
        config.onError?.(error instanceof Error ? error.message : "Failed to synthesize speech");
      }
    },
    []
  );

  const stopStreaming = useCallback(() => {
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  }, []);

  return {
    streamTTS,
    stopStreaming,
  };
}
