import type { TraceEvent } from './types.ts';
import { evaluate, stripComment } from './lineFocus.ts';

// Every call the trace recorded, as a tree: who called whom, when it ran and what it returned.
export interface CallNode {
  id: number; parent: number | null; children: number[];
  func: string; params: Record<string, unknown>; depth: number;
  /** First step inside the call, and first step after it ended (trace.length while unfinished). */
  enter: number; exit: number;
  /** Recorded or rebuilt from the return statement; undefined when it cannot be known. */
  value?: unknown;
  /** The return expression with numbers filled in, when it needed computing. */
  work?: string;
  /** Step at which `value` is first known. */
  valueStep?: number;
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function buildCallTree(trace: TraceEvent[], code: string): CallNode[] {
  const lines = code.split(/\r?\n/).map(stripComment);
  const isHeader = (line: number, func: string) => new RegExp(`^[\\w:<>,&*~\\s[\\]]+\\b${escape(func.replace(/^.*::/, ''))}\\s*\\(.*\\)\\s*(?:const\\s*)?\\{?$`).test(lines[line - 1] ?? '') && !/;$/.test(lines[line - 1] ?? '');
  const nodes: CallNode[] = [], open: CallNode[] = [];
  const lastSeen = new Map<number, number>();
  // The call's last return statement, with the values it would compute from.
  const returning = new Map<number, { expr: string; vars: Record<string, unknown>; from: number }>();
  const close = (step: number) => {
    const node = open.pop()!;
    node.exit = step;
    const ret = returning.get(node.id);
    if (node.value === undefined && ret) {
      const { value, work } = returnValue(ret.expr, ret.vars, node.func, node.children.map(id => nodes[id]).filter(child => child.enter > ret.from));
      if (value !== undefined) { node.value = value; node.work = work; node.valueStep = Math.max(node.enter, step - 1); }
    }
  };
  trace.forEach((event, step) => {
    const stack = event.callStack;
    if (!stack.length) { while (open.length) close(step); return; }
    while (open.length > stack.length) close(step);
    const top = stack[stack.length - 1], at = open[stack.length - 1];
    // The same depth can already be a sibling call: the first one returned and the next one started.
    // `last` is the latest step at which the open call itself was on top.
    const last = at && trace[lastSeen.get(at.id) ?? at.enter];
    if (at && last) {
      const before = last.callStack[stack.length - 1], source = (lines[event.line - 1] ?? '').trim(), first = trace[at.enter].line;
      // GDB does not stop on a return line again after the calls in it, so being elsewhere means a new call.
      const returned = stack.length > 1 && !source.startsWith('}') && /^(?:else\s+|if\s*\(.*\)\s*)?return\b/.test((lines[last.line - 1] ?? '').trim()) && (event.line !== last.line || lastSeen.get(at.id) === step - 1);
      const restarted = event.line !== last.line && isHeader(event.line, top.func);
      // A void function has no return to see: it is back on its first line (not a loop) with other arguments.
      const again = event.line === first && last.line !== first && !/^(?:for|while|do)\b/.test(source) && JSON.stringify(top.params) !== JSON.stringify(before.params);
      if (before.func !== top.func || (before.id !== undefined && before.id !== top.id) || (top.id === undefined && event.event === 'line' && (returned || restarted || again))) close(step);
    }
    while (open.length < stack.length) {
      const frame = stack[open.length], parent = open[open.length - 1];
      const node: CallNode = { id: nodes.length, parent: parent?.id ?? null, children: [], func: frame.func, params: { ...frame.params }, depth: open.length, enter: step, exit: trace.length };
      parent?.children.push(node.id);
      nodes.push(node); open.push(node);
    }
    const node = open[open.length - 1];
    lastSeen.set(node.id, step);
    if (top.returnValue !== undefined) { node.value = top.returnValue; node.valueStep = step; }
    const ret = /\breturn\s+(.+?);?\s*\}?$/.exec((lines[event.line - 1] ?? '').trim());
    if (ret && event.event === 'line') returning.set(node.id, { expr: ret[1].replace(/;.*$/, ''), vars: event.variables, from: step });
  });
  while (open.length) close(trace.length);
  return nodes;
}

// "return fib(n - 1) + fib(n - 2)" with n and each inner call's own result filled in.
function returnValue(expr: string, vars: Record<string, unknown>, func: string, calls: CallNode[]): { value?: number | boolean; work?: string } {
  const name = func.replace(/^.*::/, '');
  let text = expr, used = 0;
  for (let guard = 0; guard < 8; guard++) {
    const m = new RegExp(`\\b${escape(name)}\\s*\\(`).exec(text);
    if (!m) break;
    let depth = 0, end = m.index + m[0].length - 1;
    for (; end < text.length; end++) { if (text[end] === '(') depth++; else if (text[end] === ')' && --depth === 0) break; }
    const value = calls.filter(c => c.func === func)[used++]?.value;
    if (typeof value !== 'number' && typeof value !== 'boolean') return {};
    text = `${text.slice(0, m.index)}(${Number(value) < 0 ? `0 - ${-Number(value)}` : value})${text.slice(end + 1)}`;
  }
  text = text.replace(/\b([A-Za-z_]\w*)((?:\s*\[\s*\w+\s*\])*)/g, (whole, id: string, index: string) => {
    let value = vars[id];
    for (const [, key] of index.matchAll(/\[\s*(\w+)\s*\]/g)) value = Array.isArray(value) ? value[/^\d+$/.test(key) ? Number(key) : Number(vars[key])] : undefined;
    return typeof value === 'number' || typeof value === 'boolean' ? (Number(value) < 0 ? `(0 - ${-Number(value)})` : String(value)) : whole;
  });
  const work = text.replace(/\((\d+)\)/g, '$1').trim();
  for (let guard = 0; guard < 4; guard++) {
    const next = text.replace(/\b(?:std::)?(max|min)\s*\(([^(),]+),([^(),]+)\)/g, (whole, fn, a, b) => {
      const x = evaluate(a), y = evaluate(b);
      return typeof x === 'number' && typeof y === 'number' ? String(Math[fn as 'max' | 'min'](x, y)) : whole;
    });
    if (next === text) break;
    text = next;
  }
  const value = evaluate(text);
  return value === undefined || typeof value === 'string' ? {} : { value, work: work === String(value) ? undefined : work };
}

export type CallState = 'running' | 'waiting' | 'done';
export const callState = (node: CallNode, step: number, running: number | undefined): CallState => step >= node.exit ? 'done' : node.id === running ? 'running' : 'waiting';

/** The deepest call still open at `step`. */
export function runningCall(nodes: CallNode[], step: number): number | undefined {
  let found: CallNode | undefined;
  for (const node of nodes) if (node.enter <= step && step < node.exit && (!found || node.depth >= found.depth)) found = node;
  return found?.id;
}
