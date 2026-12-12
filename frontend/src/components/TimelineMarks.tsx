import { useMemo } from 'react';
import type { StepFacts } from '../engine/traceFacts';

const KINDS: { label: string; color: string; row: number; has: (f: StepFacts) => boolean }[] = [
  { label: 'điều kiện đúng', color: '#22c55e', row: 0, has: f => f.compared === true },
  { label: 'ghi mảng', color: '#f59e0b', row: 1, has: f => f.writes > 0 && !f.swap },
  { label: 'đổi chỗ', color: '#a855f7', row: 1, has: f => !!f.swap },
  { label: 'gọi hàm', color: '#3b82f6', row: 2, has: f => f.enters },
  { label: 'trả về', color: '#14b8a6', row: 2, has: f => f.leaves },
  { label: 'in ra', color: '#ec4899', row: 3, has: f => f.prints },
];

const useMarks = (facts: StepFacts[]) =>
  useMemo(() => KINDS.map(kind => ({ ...kind, steps: facts.flatMap((f, i) => kind.has(f) ? [i] : []) })).filter(k => k.steps.length), [facts]);

/** What each dot colour on the timeline means (only the kinds this run has). */
export function TimelineLegend({ facts }: { facts: StepFacts[] }) {
  const marks = useMarks(facts);
  if (!marks.length) return null;
  return <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px]">{marks.map(m => <span key={m.label}><b style={{ color: m.color }}>●</b> {m.label}</span>)}</div>;
}

/** Dots under the step slider for what happens at each step. */
export function TimelineMarks({ facts, legend = true }: { facts: StepFacts[]; legend?: boolean }) {
  const marks = useMarks(facts);
  if (!marks.length || facts.length < 2) return null;
  const rows = [...new Set(marks.map(m => m.row))].sort();
  return <div aria-hidden="true" title={legend ? undefined : `Chấm màu: ${marks.map(m => m.label).join(', ')}`}>
    {/* Inset by half a slider thumb, so a dot sits under the thumb at its step. */}
    <svg className="block w-full overflow-visible" height={rows.length * 4} viewBox={`0 0 ${facts.length - 1} ${rows.length * 4}`} preserveAspectRatio="none" style={{ padding: '0 8px' }}>
      {marks.map(m => <path key={m.label} d={m.steps.map(i => `M${i},${rows.indexOf(m.row) * 4 + 2}h0`).join('')} stroke={m.color} strokeWidth="4" strokeLinecap="round" vectorEffect="non-scaling-stroke" fill="none" />)}
    </svg>
    {legend && <div className="px-2 mt-0.5 text-[var(--text-secondary)]"><TimelineLegend facts={facts} /></div>}
  </div>;
}
