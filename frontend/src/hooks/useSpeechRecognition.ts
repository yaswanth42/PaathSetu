import { useCallback, useRef, useState } from 'react';

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  }
}

export function useSpeechRecognition() {
  const SpeechCtor = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : undefined;
  const supported = Boolean(SpeechCtor);

  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<SpeechRecognitionInstance | null>(null);

  const start = useCallback(
    (lang: 'te-IN' | 'en-IN', onTranscript: (text: string) => void) => {
      if (!SpeechCtor) {
        setError('Voice recognition is not supported in this browser. Please type your question below.');
        return;
      }
      setError(null);
      try {
        const rec = new SpeechCtor();
        rec.lang = lang;
        rec.continuous = false;
        rec.interimResults = false;
        rec.onresult = (event) => {
          const transcript = event.results?.[0]?.[0]?.transcript || '';
          if (transcript) onTranscript(transcript);
        };
        rec.onerror = (event) => {
          if (event.error === 'not-allowed') {
            setError('Microphone permission denied. Allow microphone access or type your question.');
          } else if (event.error === 'language-not-supported') {
            setError('Telugu voice input is unavailable on this browser. Switching to text or English input.');
          } else {
            setError(`Voice input notice: ${event.error}. You can type your question directly.`);
          }
          setListening(false);
        };
        rec.onend = () => setListening(false);
        recRef.current = rec;
        setListening(true);
        rec.start();
      } catch {
        setError('Could not start microphone. Please type your question instead.');
        setListening(false);
      }
    },
    [SpeechCtor]
  );

  const stop = useCallback(() => {
    try {
      recRef.current?.stop();
    } catch {
      // ignore
    }
    setListening(false);
  }, []);

  return { supported, listening, error, start, stop, clearError: () => setError(null) };
}
