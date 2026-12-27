import React, { createContext, useContext, useEffect, useState } from 'react';

interface AccessibilityValue {
  fontSize: number; // 14 to 22
  highContrast: boolean;
  setFontSize: (n: number) => void;
  increaseFont: () => void;
  decreaseFont: () => void;
  toggleHighContrast: () => void;
}

const AccessibilityContext = createContext<AccessibilityValue | undefined>(undefined);

export const AccessibilityProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [fontSize, setFontSizeState] = useState<number>(() => {
    const saved = Number(localStorage.getItem('ps_font_size'));
    return saved >= 14 && saved <= 22 ? saved : 16;
  });
  const [highContrast, setHighContrast] = useState<boolean>(() => localStorage.getItem('ps_high_contrast') === 'true');

  useEffect(() => {
    document.documentElement.style.setProperty('--ps-font-size', `${fontSize}px`);
    localStorage.setItem('ps_font_size', String(fontSize));
  }, [fontSize]);

  useEffect(() => {
    document.documentElement.classList.toggle('high-contrast', highContrast);
    localStorage.setItem('ps_high_contrast', String(highContrast));
  }, [highContrast]);

  return (
    <AccessibilityContext.Provider
      value={{
        fontSize,
        highContrast,
        setFontSize: (n) => setFontSizeState(Math.min(22, Math.max(14, n))),
        increaseFont: () => setFontSizeState((f) => Math.min(22, f + 1)),
        decreaseFont: () => setFontSizeState((f) => Math.max(14, f - 1)),
        toggleHighContrast: () => setHighContrast((c) => !c),
      }}
    >
      {children}
    </AccessibilityContext.Provider>
  );
};

export function useAccessibility(): AccessibilityValue {
  const ctx = useContext(AccessibilityContext);
  if (!ctx) throw new Error('useAccessibility must be used inside AccessibilityProvider');
  return ctx;
}
