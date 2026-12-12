import { useState, type KeyboardEvent, type PointerEvent } from 'react';

/** A number the learner adjusts (pane width, drawer height), remembered in this browser. */
export function useStoredNumber(key: string, initial: number, min: number, max: number): [number, (value: number) => void] {
  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  const [value, setValue] = useState(() => {
    try {
      const saved = Number(localStorage.getItem(key));
      return Number.isFinite(saved) && saved > 0 ? clamp(saved) : initial;
    } catch { return initial; }
  });
  return [value, next => {
    const safe = clamp(next);
    setValue(safe);
    try { localStorage.setItem(key, String(Math.round(safe))); } catch { /* Size is kept for this visit. */ }
  }];
}

interface SplitterProps {
  /** 'columns': a vertical bar dragged sideways. 'rows': a horizontal bar dragged up and down. */
  direction: 'columns' | 'rows';
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  initial: number;
  onChange: (value: number) => void;
  /** New value for a pointer position, given the bar itself. */
  fromPointer: (x: number, y: number, bar: HTMLElement) => number;
}

export function Splitter({ direction, label, value, min, max, step, initial, onChange, fromPointer }: SplitterProps) {
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) onChange(fromPointer(e.clientX, e.clientY, e.currentTarget));
  };
  const key = (e: KeyboardEvent) => {
    const delta = direction === 'columns'
      ? ({ ArrowLeft: -step, ArrowRight: step } as Record<string, number>)[e.key]
      : ({ ArrowDown: -step, ArrowUp: step } as Record<string, number>)[e.key];
    if (delta === undefined) return;
    e.preventDefault();
    e.stopPropagation();
    onChange(value + delta);
  };
  return <div className={`splitter splitter-${direction}`} role="separator" tabIndex={0} aria-label={label}
    aria-orientation={direction === 'columns' ? 'vertical' : 'horizontal'} aria-valuenow={Math.round(value)} aria-valuemin={min} aria-valuemax={max}
    title={`${label}: kéo, hoặc dùng phím mũi tên. Bấm đúp để về mặc định.`}
    onPointerDown={e => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); }}
    onPointerMove={move} onDoubleClick={() => onChange(initial)} onKeyDown={key} />;
}

/** One of a few named choices, remembered in this browser. */
export function useStoredChoice<T extends string>(key: string, initial: T, choices: T[]): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(() => {
    try { const saved = localStorage.getItem(key) as T; return choices.includes(saved) ? saved : initial; } catch { return initial; }
  });
  return [value, next => {
    setValue(next);
    try { localStorage.setItem(key, next); } catch { /* The choice is kept for this visit. */ }
  }];
}
