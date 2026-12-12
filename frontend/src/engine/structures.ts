import type { VariableRoleMap } from './types.ts';
import { stripComment } from './lineFocus.ts';

// What each variable is, read from its declaration: the tracer hands over a stack, a queue and a set
// as plain lists, so only the code tells them apart.
export type StructureKind = 'vector' | 'array' | 'matrix' | 'string' | 'stack' | 'queue' | 'deque' | 'priority-queue' | 'map' | 'set';
export interface Structure { kind: StructureKind; /** priority_queue with greater<>: smallest on top. */ smallest?: boolean }

export const STRUCTURE_LABEL: Record<StructureKind, string> = {
  vector: 'Vector', array: 'Mảng', matrix: 'Bảng 2 chiều', string: 'Chuỗi', stack: 'Ngăn xếp', queue: 'Hàng đợi', deque: 'Hàng đợi hai đầu',
  'priority-queue': 'Hàng đợi ưu tiên', map: 'Bảng ánh xạ', set: 'Tập hợp',
};
const CONTAINERS: StructureKind[] = ['stack', 'queue', 'deque', 'priority-queue', 'map', 'set'];
export const isContainer = (kind: StructureKind | undefined) => !!kind && CONTAINERS.includes(kind);

const TEMPLATES: Record<string, StructureKind> = {
  vector: 'vector', stack: 'stack', queue: 'queue', deque: 'deque', priority_queue: 'priority-queue', array: 'array',
  map: 'map', unordered_map: 'map', multimap: 'map', set: 'set', unordered_set: 'set', multiset: 'set',
};

export function detectStructures(code: string): Record<string, Structure> {
  const text = code.split(/\r?\n/).map(stripComment).join('\n'), found: Record<string, Structure> = {};
  const declare = (list: string, kind: StructureKind, smallest?: boolean) => {
    // "a(n, 0), b[10], c = …;" — names at the top level of the declaration.
    let depth = 0, part = '';
    const parts: string[] = [];
    for (const ch of list) {
      if ('([{<'.includes(ch)) depth++; else if (')]}>'.includes(ch)) depth--;
      if (ch === ',' && depth === 0) { parts.push(part); part = ''; } else part += ch;
    }
    for (const item of [...parts, part]) {
      const m = /^\s*[&*]*\s*([A-Za-z_]\w*)\s*((?:\[[^\]]*\]\s*)*)/.exec(item);
      if (!m) continue;
      const dims = (m[2].match(/\[/g) ?? []).length;
      const real: StructureKind = kind === 'vector' && dims ? 'matrix' : dims > 1 ? 'matrix' : kind;
      found[m[1]] = { kind: real, ...(smallest ? { smallest } : {}) };
    }
  };
  const upTo = (from: number) => {
    let depth = 0, i = from;
    for (; i < text.length; i++) { if ('([{'.includes(text[i])) depth++; else if (')]}'.includes(text[i]) && --depth < 0) break; else if (text[i] === ';' && depth <= 0) break; }
    return text.slice(from, i);
  };
  const template = /\b(?:std::)?(vector|stack|queue|deque|priority_queue|array|map|unordered_map|multimap|set|unordered_set|multiset)\s*</g;
  for (let m: RegExpExecArray | null; (m = template.exec(text));) {
    let depth = 0, i = m.index + m[0].length - 1;
    for (; i < text.length; i++) { if (text[i] === '<') depth++; else if (text[i] === '>' && --depth === 0) break; }
    const inner = text.slice(m.index + m[0].length, i);
    const rest = text.slice(i + 1);
    template.lastIndex = i + 1;
    // A parameter or a declaration: a name comes next (not "::iterator" or ">").
    if (!/^\s*[&*]*\s*[A-Za-z_]\w*\s*[[({;,=:)]/.test(rest)) continue;
    const nested = m[1] === 'vector' && /^\s*(?:std::)?vector\s*</.test(inner);
    const kind = nested ? 'matrix' : TEMPLATES[m[1]];
    // Inside a parameter list only the first name belongs to this type.
    const inParams = /^\s*[&*]*\s*[A-Za-z_]\w*\s*[,)]/.test(rest) && text.lastIndexOf('(', m.index) > Math.max(text.lastIndexOf(';', m.index), text.lastIndexOf('{', m.index), text.lastIndexOf('}', m.index));
    declare(inParams ? /^\s*[&*]*\s*\w+/.exec(rest)![0] : upTo(i + 1), kind, m[1] === 'priority_queue' && /\bgreater\b/.test(inner));
  }
  for (const m of text.matchAll(/\b(?:std::)?string\s+(?!&?\s*\w+\s*\([^)]*\)\s*\{)/g)) declare(upTo(m.index! + m[0].length).replace(/\).*$/s, ''), 'string');
  for (const m of text.matchAll(/\b(?:int|long|short|double|float|char|bool|size_t|ll)\s+((?:[A-Za-z_]\w*[^;(){}]*)?\[[^;]*);/g)) {
    for (const part of m[1].replace(/\{[^}]*\}/g, '').split(/,(?![^[]*\])/)) if (/^\s*\*?\s*\w+\s*\[/.test(part)) declare(part, 'array');
  }
  return found;
}

const ROLE_KIND: Record<string, StructureKind> = {
  stack: 'stack', queue: 'queue', deque: 'deque', 'priority-queue': 'priority-queue', map: 'map', set: 'set', array: 'array', 'dp-table': 'matrix',
};
/** The learner's choice in the Biến tab, else what the declaration says. */
export function structureOf(name: string, detected: Record<string, Structure>, roles: VariableRoleMap): Structure | undefined {
  const chosen = ROLE_KIND[roles[name] ?? ''];
  return chosen ? { ...(detected[name]?.kind === chosen ? detected[name] : {}), kind: chosen } : detected[name];
}

/** How many cells of a fixed-size array the program really uses (n of int a[100]); undefined when unclear. */
export function usedLength(code: string, vars: Record<string, unknown>, array: string, length: number): { size: number; from: string } | undefined {
  const text = code.split(/\r?\n/).map(stripComment).join(' ');
  if (!new RegExp(`\\b${array}\\s*\\[\\s*\\w+\\s*\\]`).test(text)) return undefined;
  let best: { size: number; from: string } | undefined;
  for (const m of text.matchAll(/\bfor\s*\([^;]*;\s*(\w+)\s*(<=?)\s*([A-Za-z_]\w*)\s*(?:;|&&)/g)) {
    const [, index, op, bound] = m, n = vars[bound];
    if (!Number.isInteger(n) || !new RegExp(`\\b${array}\\s*\\[\\s*${index}\\b`).test(text)) continue;
    const size = (n as number) + (op === '<=' ? 1 : 0);
    if (!best || size > best.size) best = { size, from: op === '<=' ? `${bound} + 1` : bound };
  }
  if (!best && Number.isInteger(vars.n)) best = { size: vars.n as number, from: 'n' };
  return best && best.size > 0 && best.size < length ? best : undefined;
}
