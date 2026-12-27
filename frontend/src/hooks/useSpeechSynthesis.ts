import { useCallback, useEffect, useState } from 'react';

export function useSpeechSynthesis() {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [rate, setRate] = useState(0.95);
  const [lastText, setLastText] = useState('');
  const [lastLang, setLastLang] = useState<'te-IN' | 'en-IN'>('te-IN');

  useEffect(() => {
    return () => {
      if (supported) window.speechSynthesis.cancel();
    };
  }, [supported]);

  const speak = useCallback(
    (text: string, lang: 'te-IN' | 'en-IN' = 'te-IN') => {
      if (!supported || !text.trim()) return;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang;
      utter.rate = rate;

      const voices = window.speechSynthesis.getVoices();
      const matchingVoice = voices.find((v) => v.lang.toLowerCase().startsWith(lang.slice(0, 2).toLowerCase()));
      if (matchingVoice) utter.voice = matchingVoice;

      utter.onstart = () => {
        setSpeaking(true);
        setPaused(false);
      };
      utter.onend = () => {
        setSpeaking(false);
        setPaused(false);
      };
      utter.onerror = () => {
        setSpeaking(false);
        setPaused(false);
      };

      setLastText(text);
      setLastLang(lang);
      window.speechSynthesis.speak(utter);
    },
    [supported, rate]
  );

  const togglePause = useCallback(() => {
    if (!supported) return;
    if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
      window.speechSynthesis.pause();
      setPaused(true);
    } else if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      setPaused(false);
    }
  }, [supported]);

  const stop = useCallback(() => {
    if (!supported) return;
    window.speechSynthesis.cancel();
    setSpeaking(false);
    setPaused(false);
  }, [supported]);

  const replay = useCallback(() => {
    if (lastText) speak(lastText, lastLang);
  }, [lastText, lastLang, speak]);

  return { supported, speaking, paused, rate, setRate, speak, togglePause, stop, replay };
}
