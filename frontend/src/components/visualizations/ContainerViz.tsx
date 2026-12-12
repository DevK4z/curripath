import type { TraceEvent } from '../../engine/types';
import { STRUCTURE_LABEL, type Structure } from '../../engine/structures';
import { formatObserved, sameCallContext } from '../../engine/stepState';

const NEW = '#22c55e', TOP = '#0ea5e9';
const MAX = 40;

const short = (value: unknown): string => {
  if (value && typeof value === 'object' && 'first' in value && 'second' in value) return `(${short((value as any).first)}, ${short((value as any).second)})`;
  const text = value === null ? '?' : typeof value === 'object' ? JSON.stringify(value) : String(value);
  return text.length > 16 ? `${text.slice(0, 15)}…` : text;
};

function Item({ value, label, fresh, top }: { value: unknown; label?: string; fresh?: boolean; top?: boolean }) {
  const color = fresh ? NEW : top ? TOP : undefined;
  return <div className={`flex items-center justify-center gap-2 rounded-lg border-2 px-3 min-w-[52px] min-h-[36px] font-mono text-sm font-semibold ${fresh ? 'pop-in' : ''}`} title={formatObserved(value)}
    style={{ borderColor: color ?? 'var(--border)', background: color ? `color-mix(in srgb, ${color} 16%, var(--bg-panel))` : 'var(--bg-panel)' }}>
    {short(value)}{label && <span className="text-[10px] font-sans font-medium text-[var(--text-secondary)]">{label}</span>}
  </div>;
}

/** Heap order drawn as the binary tree it stands for: children of i are 2i+1 and 2i+2. */
function HeapTree({ items, smallest, isNew }: { items: unknown[]; smallest?: boolean; isNew: (i: number) => boolean }) {
  const shown = items.slice(0, 31), levels = Math.floor(Math.log2(shown.length)) + 1;
  const cell = Math.max(52, ...shown.map(v => short(v).length * 8 + 18)), width = Math.max(cell, 2 ** (levels - 1) * (cell + 8)), step = 58;
  const at = (i: number) => { const level = Math.floor(Math.log2(i + 1)), k = i + 1 - 2 ** level, w = width / 2 ** level; return { x: w * k + w / 2, y: 18 + level * step }; };
  return <div className="overflow-x-auto"><svg width={width} height={levels * step - 18} className="block" role="img" aria-label={`Đống ${items.length} phần tử, ${smallest ? 'nhỏ' : 'lớn'} nhất ở trên cùng`}>
    {shown.map((_, i) => i > 0 && <line key={i} x1={at(i).x} y1={at(i).y} x2={at((i - 1) >> 1).x} y2={at((i - 1) >> 1).y} stroke="var(--border)" strokeWidth="2" />)}
    {shown.map((v, i) => {
      const { x, y } = at(i), color = isNew(i) ? NEW : i === 0 ? TOP : undefined;
      return <g key={i}><rect x={x - cell / 2 + 2} y={y - 16} width={cell - 4} height={32} rx={9} fill={color ? `color-mix(in srgb, ${color} 16%, var(--bg-panel))` : 'var(--bg-panel)'} stroke={color ?? 'var(--border)'} strokeWidth="2" />
        <text x={x} y={y + 5} textAnchor="middle" fontSize="13" fontWeight="600" fontFamily="ui-monospace,monospace" fill="var(--text-primary)">{short(v)}</text></g>;
    })}
  </svg></div>;
}

/** A stack, queue, set or map drawn the way it is used rather than as a row of cells. */
export function ContainerViz({ name, structure, event, prevEvent }: { name: string; structure: Structure; event: TraceEvent; prevEvent?: TraceEvent | null }) {
  const raw = event.variables[name], old = sameCallContext(event, prevEvent) ? prevEvent!.variables[name] : undefined;
  const { kind } = structure;
  const isMap = kind === 'map';
  const entries: [string, unknown][] = isMap
    ? Array.isArray(raw) ? raw.map((p: any) => [short(p?.first ?? p), p?.second]) : Object.entries((raw ?? {}) as object)
    : [];
  const items: unknown[] = isMap ? [] : Array.isArray(raw) ? raw : [];
  const before = Array.isArray(old) ? old as unknown[] : undefined;
  const size = isMap ? entries.length : items.length;
  const text = (v: unknown) => JSON.stringify(v);
  // Which items were not there one step ago, counting duplicates.
  const spare = new Map<string, number>();
  before?.forEach(v => spare.set(text(v), (spare.get(text(v)) ?? 0) + 1));
  const fresh = items.map(v => { if (!before) return false; const left = spare.get(text(v)) ?? 0; if (left) { spare.set(text(v), left - 1); return false; } return true; });
  const removed = !isMap && before && before.length > items.length ? before.filter(v => { const left = spare.get(text(v)) ?? 0; if (left) { spare.set(text(v), left - 1); return true; } return false; }) : [];
  const shown = items.slice(0, MAX);

  let body;
  if (!size) body = <p className="text-sm text-[var(--text-secondary)] border-2 border-dashed border-[var(--border)] rounded-lg px-4 py-2 inline-block">đang rỗng</p>;
  else if (kind === 'stack') body = <div className="inline-flex flex-col-reverse gap-1 border-x-2 border-b-2 border-[var(--border)] rounded-b-lg p-2 min-w-[96px]">
    {items.slice(-MAX).map((v, k, list) => { const top = k === list.length - 1; return <Item key={k} value={v} fresh={fresh[items.length - list.length + k]} top={top} label={top ? 'đỉnh' : undefined} />; })}
  </div>;
  else if (kind === 'priority-queue') body = <HeapTree items={items} smallest={structure.smallest} isNew={i => fresh[i]} />;
  else if (isMap) {
    const was = old && typeof old === 'object' ? Array.isArray(old) ? new Map(old.map((p: any) => [short(p?.first ?? p), p?.second])) : new Map(Object.entries(old)) : undefined;
    body = <table className="font-mono text-sm border-separate" style={{ borderSpacing: 3 }}><thead><tr className="text-xs text-[var(--text-secondary)]"><th className="px-3 text-left font-normal">khóa</th><th className="px-3 text-left font-normal">giá trị</th></tr></thead>
      <tbody>{entries.slice(0, MAX).map(([key, value]) => {
        const changed = was && text(was.get(key)) !== text(value);
        return <tr key={key}>{[key, short(value)].map((t, c) => <td key={c} className="rounded border-2 px-3 py-1" style={{ borderColor: changed ? NEW : 'var(--border)', background: changed ? `color-mix(in srgb, ${NEW} 16%, var(--bg-panel))` : 'var(--bg-panel)' }}>{t}</td>)}</tr>;
      })}</tbody></table>;
  } else body = <div className="flex flex-wrap items-center gap-1.5">
    {(kind === 'queue' || kind === 'deque') && <span className="text-xs text-[var(--text-secondary)]">{kind === 'queue' ? 'ra ←' : 'đầu'}</span>}
    {shown.map((v, i) => <Item key={i} value={v} fresh={fresh[i]} top={kind !== 'set' && i === 0} />)}
    {(kind === 'queue' || kind === 'deque') && <span className="text-xs text-[var(--text-secondary)]">{kind === 'queue' ? '← vào' : 'cuối'}</span>}
  </div>;

  const note = kind === 'stack' ? 'vào sau ra trước' : kind === 'queue' ? 'vào trước ra trước' : kind === 'priority-queue' ? `${structure.smallest ? 'nhỏ' : 'lớn'} nhất ra trước` : kind === 'set' ? 'không trùng' : kind === 'deque' ? 'thêm và lấy ở cả hai đầu' : 'khóa → giá trị';
  return <section data-var={name} className="p-4 min-w-0" aria-label={`${STRUCTURE_LABEL[kind]} ${name}`}>
    <div className="flex flex-wrap items-baseline gap-x-3 mb-2">
      <h3 className="text-base font-semibold">{STRUCTURE_LABEL[kind]} <span className="font-mono text-[var(--accent)]">{name}</span></h3>
      <span className="text-xs text-[var(--text-secondary)]">{size} phần tử · {note}{size > MAX ? ` · hiển thị ${MAX}` : ''}</span>
    </div>
    {body}
    {removed.length > 0 && <p className="text-xs mt-2 text-[var(--text-secondary)]">Vừa lấy ra: <span className="font-mono line-through">{removed.map(short).join(', ')}</span></p>}
  </section>;
}
