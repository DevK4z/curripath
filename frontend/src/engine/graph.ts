import type { TraceEvent } from './types.ts';

// An adjacency list drawn as nodes and edges, with how far a traversal has come.
export type NodeState = 'new' | 'waiting' | 'visited' | 'current' | 'looking';
export interface GraphNode { id: number; x: number; y: number; state: NodeState; note?: string }
export interface GraphEdge { from: number; to: number; weight?: unknown; directed: boolean; active: boolean }
export interface GraphView { name: string; nodes: GraphNode[]; edges: GraphEdge[]; marks?: string; queue?: string; width: number; height: number }

const GRAPH_NAME = /^(?:adj\w*|g|gr|graph|ke|dsk|edges?)$/i;
const VISITED = /^(?:vis\w*|seen|used|dd|danhdau|tham|mark\w*)$/i, DISTANCE = /^(?:dist\w*|d|level|lv|kc)$/i;
const CURRENT = ['u', 'cur', 'node', 'x'], NEXT = ['v', 'to', 'next', 'y', 'w'];
const MAX_NODES = 24;

/** The variable holding an adjacency list: a list of lists of node numbers, named like one. */
export function graphVariable(vars: Record<string, unknown>): string | undefined {
  return Object.keys(vars).find(name => {
    const rows = vars[name];
    if (!GRAPH_NAME.test(name) || !Array.isArray(rows) || rows.length < 2 || !rows.every(Array.isArray)) return false;
    return rows.every(row => (row as unknown[]).every(item => { const to = target(item); return to !== undefined && to >= 0 && to < rows.length; }));
  });
}

const target = (item: unknown): number | undefined => Number.isInteger(item) ? item as number
  : item && typeof item === 'object' && Number.isInteger((item as any).first) ? (item as any).first : undefined;

export function layoutGraph(event: TraceEvent, queues: string[] = []): GraphView | undefined {
  const vars = event.variables, name = graphVariable(vars);
  if (!name) return undefined;
  const rows = vars[name] as unknown[][];
  // 1-based graphs leave node 0 unused, and fixed-size ones leave a tail.
  const touched = new Set<number>();
  rows.forEach((row, i) => row.forEach(item => { touched.add(i); touched.add(target(item)!); }));
  const n = Number.isInteger(vars.n) ? vars.n as number : undefined;
  const oneBased = !touched.has(0) && n !== undefined && rows.length > n;
  const last = n !== undefined && n > 0 && n <= rows.length ? (oneBased ? n : n - 1) : Math.max(-1, ...touched);
  const ids = rows.map((_, i) => i).filter(i => touched.has(i) || (i <= last && !(oneBased && i === 0))).slice(0, MAX_NODES);
  if (!ids.length) return undefined;

  const list = (pattern: RegExp) => Object.keys(vars).find(k => pattern.test(k) && Array.isArray(vars[k]) && (vars[k] as unknown[]).length >= ids[ids.length - 1] && !(vars[k] as unknown[]).some(Array.isArray));
  const marks = list(VISITED), distances = list(DISTANCE);
  const reached = (id: number) => {
    if (marks) return !!(vars[marks] as unknown[])[id];
    const d = distances ? (vars[distances] as unknown[])[id] : undefined;
    return typeof d === 'number' && d >= 0 && d < 1e8;
  };
  const queue = queues.find(q => Array.isArray(vars[q]));
  const waiting = new Set(queue ? (vars[queue] as unknown[]).map(target) : []);
  const pick = (names: string[]) => names.map(k => vars[k]).find(v => Number.isInteger(v) && ids.includes(v as number)) as number | undefined;
  const current = pick(CURRENT), looking = current === undefined ? undefined : pick(NEXT);

  // A ring keeps every edge visible and every node in place from step to step.
  const radius = Math.max(70, ids.length * 17), side = 34, size = (radius + side) * 2;
  const nodes = ids.map((id, k): GraphNode => {
    const angle = -Math.PI / 2 + 2 * Math.PI * k / ids.length;
    const d = distances ? (vars[distances] as unknown[])[id] : undefined;
    return {
      id, x: size / 2 + radius * Math.cos(angle), y: size / 2 + radius * Math.sin(angle),
      state: id === current ? 'current' : id === looking ? 'looking' : waiting.has(id) ? 'waiting' : reached(id) ? 'visited' : 'new',
      note: typeof d === 'number' && d >= 0 && d < 1e8 ? `${distances} = ${d}` : undefined,
    };
  });
  const shown = new Set(ids), has = (a: number, b: number) => rows[a]?.some(item => target(item) === b);
  const edges: GraphEdge[] = [];
  for (const from of ids) for (const item of rows[from]) {
    const to = target(item)!;
    if (!shown.has(to)) continue;
    const both = has(to, from);
    if (both && to < from) continue; // drawn once from the smaller end
    if (edges.some(e => e.from === from && e.to === to)) continue;
    edges.push({
      from, to, directed: !both, weight: typeof item === 'object' ? (item as any).second : undefined,
      active: (from === current && to === looking) || (both && to === current && from === looking),
    });
  }
  return { name, nodes, edges, marks: marks ?? distances, queue, width: size, height: size };
}
