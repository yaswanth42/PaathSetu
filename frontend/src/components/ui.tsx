import React from 'react';
import { AiMode } from '../types';

export const Badge: React.FC<{
  children: React.ReactNode;
  variant?: 'indigo' | 'teal' | 'amber' | 'rose' | 'slate' | 'emerald';
  className?: string;
}> = ({ children, variant = 'slate', className = '' }) => {
  const styles: Record<string, string> = {
    indigo: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    teal: 'bg-teal-50 text-teal-700 border-teal-200',
    amber: 'bg-amber-50 text-amber-800 border-amber-200',
    rose: 'bg-rose-50 text-rose-700 border-rose-200',
    slate: 'bg-slate-100 text-slate-700 border-slate-200',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles[variant]} ${className}`}
    >
      {children}
    </span>
  );
};

export const AiModeBadge: React.FC<{ mode: AiMode | string }> = ({ mode }) => {
  const normalized = (mode || 'DEMO').toUpperCase();
  const variant = normalized === 'LIVE AI' ? 'emerald' : normalized === 'LOCAL' ? 'teal' : 'amber';
  return (
    <Badge variant={variant} className="uppercase tracking-wide">
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          variant === 'emerald' ? 'bg-emerald-500' : variant === 'teal' ? 'bg-teal-500' : 'bg-amber-500'
        }`}
      />
      {normalized} MODE
    </Badge>
  );
};

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div className={`ps-card rounded-2xl border border-slate-200/80 bg-white shadow-soft ${className}`}>
    {children}
  </div>
);

export const AudioBar: React.FC<{
  label: string;
  supported: boolean;
  speaking: boolean;
  paused: boolean;
  rate: number;
  onRateChange: (r: number) => void;
  onPlay: () => void;
  onTogglePause: () => void;
  onReplay: () => void;
  onStop: () => void;
}> = ({ label, supported, speaking, paused, rate, onRateChange, onPlay, onTogglePause, onReplay, onStop }) => {
  if (!supported) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
        Audio synthesis is unavailable in this browser. Read-along text remains fully accessible.
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-teal-200/80 bg-teal-50/70 px-3 py-2">
      <span className="text-xs font-medium text-teal-800 mr-1">{label}</span>
      {!speaking ? (
        <button
          type="button"
          onClick={onPlay}
          className="rounded-lg bg-teal-600 px-3 py-1 text-xs font-medium text-white hover:bg-teal-700"
        >
          Play Audio
        </button>
      ) : (
        <>
          <button
            type="button"
            onClick={onTogglePause}
            className="rounded-lg bg-teal-600 px-3 py-1 text-xs font-medium text-white hover:bg-teal-700"
          >
            {paused ? 'Resume' : 'Pause'}
          </button>
          <button
            type="button"
            onClick={onReplay}
            className="rounded-lg border border-teal-300 bg-white px-2.5 py-1 text-xs font-medium text-teal-800 hover:bg-teal-100"
          >
            Replay
          </button>
          <button
            type="button"
            onClick={onStop}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            Stop
          </button>
        </>
      )}
      <label className="ml-auto flex items-center gap-1.5 text-xs text-teal-900">
        Speed
        <select
          aria-label="Audio playback speed"
          value={rate}
          onChange={(e) => onRateChange(Number(e.target.value))}
          className="rounded border border-teal-300 bg-white px-1.5 py-0.5 text-xs"
        >
          <option value={0.75}>0.75x</option>
          <option value={0.95}>1.0x</option>
          <option value={1.15}>1.2x</option>
          <option value={1.35}>1.4x</option>
        </select>
      </label>
    </div>
  );
};
