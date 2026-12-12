import type { TraceEvent } from './types.ts';
import { controlledRange, indexable, lineFocus, stripComment } from './lineFocus.ts';
import { sameCallContext } from './stepState.ts';

// What each recorded step shows the program doing: the timeline's dots, the running counts and the
// cell animation are all read from here.
export interface StepFacts {
  /** An if/while condition was tested, with its result. */
  compared?: boolean;
  /** Array cells whose value was written. */
  writes: number;
  /** This step completes an exchange of two cells, directly or through a temporary. */
  swap?: { array: string; a: number; b: number };
  enters: boolean;
  leaves: boolean;
  prints: boolean;
  /** Only reads input (cin, or a loop whose whole body does). */
  input: boolean;
}

const INPUT = /^(?:(?:std::)?cin\s*>>|(?:std::)?getline\s*\(|scanf\s*\()/;

/** Lines that only read input, including the headers and braces of loops that do nothing else. */
export function inputLines(code: string): Set<number> {
  const lines = code.split(/\r?\n/).map(line => stripComment(line).trim()), result = new Set<number>();
  lines.forEach((line, i) => { if (INPUT.test(line)) result.add(i + 1); });
  // Innermost loops first, so a nested input loop makes its outer loop one too.
  for (let i = lines.length; i >= 1; i--) {
    const line = lines[i - 1];
    if (!/^for\s*\(/.test(line)) continue;
    if (/\)\s*(?:std::)?(?:cin\s*>>|scanf\s*\()/.test(line)) { result.add(i); continue; }
    const body = controlledRange(code, i);
    if (!body) continue;
    const inner = Array.from({ length: body.end - body.bodyStart + 1 }, (_, k) => body.bodyStart + k).filter(n => n !== i && !/^[{}\s;]*$/.test(lines[n - 1] ?? ''));
    if (inner.length && inner.every(n => result.has(n))) { result.add(i); for (let n = i; n <= body.end; n++) result.add(n); }
  }
  return result;
}

/** Changed cells of one array between two states, as [row, column] or [index] paths. */
export function changedCells(before: unknown, after: unknown): number[][] {
  const a = indexable(before), b = indexable(after);
  // A pointer reads as "0x…" text; its characters are not cells.
  if (!a || !b || [before, after].some(v => typeof v === 'string' && v.startsWith('0x'))) return [];
  const cells: number[][] = [];
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    if (Array.isArray(a[i]) && Array.isArray(b[i])) for (const rest of changedCells(a[i], b[i])) cells.push([i, ...rest]);
    else if (JSON.stringify(a[i]) !== JSON.stringify(b[i])) cells.push([i]);
  }
  return cells;
}

export function analyzeTrace(trace: TraceEvent[], code: string): StepFacts[] {
  const reading = inputLines(code);
  // A single changed cell that may turn out to be the first half of a swap.
  let half: { array: string; index: number; before: unknown[]; depth: number } | undefined;
  return trace.map((event, i) => {
    const prev = trace[i - 1], gdb = event.detail?.startsWith('GCC/GDB:') ?? false;
    const depth = event.callStack.length, depthBefore = prev?.callStack.length ?? depth;
    const facts: StepFacts = {
      writes: 0, enters: depth > depthBefore, leaves: depth > 0 && depth < depthBefore,
      prints: (event.stdout ?? '') !== (prev?.stdout ?? '') && event.callStack.length > 0, input: reading.has(event.line),
    };
    if (event.compareInfo) facts.compared = event.compareInfo.result;
    else if (gdb) {
      const focus = lineFocus(event, trace[i + 1], code);
      if (focus?.outcome && (focus.kind === 'if' || focus.kind === 'while')) facts.compared = focus.outcome.taken;
    }
    if (!prev || !sameCallContext(event, prev)) return facts;

    // A write that stores the value already there changes nothing but still happened.
    const ran = gdb ? lineFocus(prev, event, code)?.refs.filter(r => r.access === 'write' && r.inRange) ?? [] : [];
    const wasInput = reading.has(gdb ? prev.line : event.line);
    let changes = 0;
    for (const name of Object.keys(event.variables)) {
      const cells = changedCells(prev.variables[name], event.variables[name]);
      changes += cells.length;
      if (!cells.length || wasInput || cells.some(c => c.length > 1)) continue;
      const before = indexable(prev.variables[name])!, now = indexable(event.variables[name])!;
      const same = (x: unknown, y: unknown) => JSON.stringify(x) === JSON.stringify(y);
      if (cells.length === 2) {
        const [[a], [b]] = cells;
        if (same(now[a], before[b]) && same(now[b], before[a])) facts.swap = { array: name, a, b };
        half = undefined;
      } else if (cells.length === 1) {
        const [[b]] = cells;
        if (half && half.array === name && half.depth === depth && half.index !== b && same(now[b], half.before[half.index]) && same(now[half.index], half.before[b])) {
          facts.swap = { array: name, a: half.index, b };
          half = undefined;
        } else half = { array: name, index: b, before, depth };
      }
    }
    if (!wasInput) facts.writes = Math.max(changes, ran.length, event.arrayAccess?.mode === 'write' ? 1 : 0);
    return facts;
  });
}

export interface RunningCounts { compares: number; writes: number; swaps: number; maxDepth: number }

/** Counts from the first step up to and including each step. */
export function runningCounts(trace: TraceEvent[], facts: StepFacts[]): RunningCounts[] {
  let now: RunningCounts = { compares: 0, writes: 0, swaps: 0, maxDepth: 0 };
  return facts.map((f, i) => now = {
    compares: now.compares + (f.compared === undefined ? 0 : 1), writes: now.writes + f.writes, swaps: now.swaps + (f.swap ? 1 : 0),
    maxDepth: Math.max(now.maxDepth, trace[i].callStack.length),
  });
}

/** Where the values that just landed in cells of `name` came from: target index → source index. */
export function cellMoves(event: TraceEvent, prev: TraceEvent | null | undefined, code: string, name: string, swap: StepFacts['swap']): Map<number, number> {
  const moves = new Map<number, number>();
  if (!prev || !sameCallContext(event, prev)) return moves;
  const changed = changedCells(prev.variables[name], event.variables[name]).filter(c => c.length === 1).map(c => c[0]);
  if (!changed.length) return moves;
  if (swap?.array === name) {
    for (const i of changed) { if (i === swap.a) moves.set(i, swap.b); else if (i === swap.b) moves.set(i, swap.a); }
    return moves;
  }
  const before = indexable(prev.variables[name])!, now = indexable(event.variables[name])!;
  // GDB stops before a line runs, so the line behind this change is the previous one.
  for (const at of [prev, event]) {
    const refs = lineFocus(at, at === prev ? event : null, code)?.refs.filter(r => r.array === name && r.indices.length === 1 && r.inRange) ?? [];
    const write = refs.filter(r => r.access === 'write'), read = refs.filter(r => r.access === 'read');
    if (write.length !== 1 || read.length !== 1) continue;
    const [to, from] = [write[0].indices[0], read[0].indices[0]];
    if (to !== from && changed.includes(to) && JSON.stringify(now[to]) === JSON.stringify(before[from])) { moves.set(to, from); return moves; }
  }
  return moves;
}

/** Where "step over" lands: past the call this line makes, or past the whole loop it starts. */
export function stepOver(trace: TraceEvent[], step: number, code: string): number {
  const last = trace.length - 1, depth = trace[step]?.callStack.length ?? 0;
  if (step >= last) return Math.max(0, last);
  const line = trace[step].line;
  const loop = /^(?:\}\s*)?(?:for|while)\s*\(/.test(stripComment(code.split(/\r?\n/)[line - 1] ?? '').trim()) ? controlledRange(code, line) : undefined;
  for (let i = step + 1; i <= last; i++) {
    const at = trace[i];
    if (at.callStack.length > depth) continue;
    if (loop && at.callStack.length === depth && at.line >= line && at.line <= loop.end) continue;
    return i;
  }
  return last;
}

/** Next step at which `line` runs. */
export const nextRunOf = (trace: TraceEvent[], step: number, line: number): number | undefined => {
  const i = trace.findIndex((event, k) => k > step && event.line === line && event.callStack.length > 0);
  return i < 0 ? undefined : i;
};

/** The variables of a call waiting lower in the stack, as they were when it last ran. */
export function frameVariables(trace: TraceEvent[], step: number, index: number): Record<string, unknown> | undefined {
  for (let i = step; i >= 0 && trace[i].callStack.length > index; i--) if (trace[i].callStack.length === index + 1) return trace[i].variables;
  return undefined;
}

/** The line a call in the stack stands at. Recorded samples give only where its function starts. */
export function frameLine(trace: TraceEvent[], step: number, index: number, code: string): number | undefined {
  const event = trace[step], frame = event?.callStack[index], callee = event?.callStack[index + 1]?.func;
  if (!frame) return undefined;
  if (!callee) return event.line;
  if (event.detail?.startsWith('GCC/GDB:')) return frame.line;
  let from = frame.line;
  for (let i = step; i >= 0 && trace[i].callStack.length > index; i--) if (trace[i].callStack.length === index + 1) { from = trace[i].line; break; }
  const lines = code.split(/\r?\n/);
  for (let n = from; n <= lines.length; n++) if (new RegExp(`\\b${callee.replace(/\W/g, '')}\\s*\\(`).test(stripComment(lines[n - 1])) && !(n === frame.line && n !== from)) return n;
  return from;
}
