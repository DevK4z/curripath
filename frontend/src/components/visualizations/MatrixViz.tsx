import type { TraceEvent } from '../../engine/types';
import { indexVariables, type LineFocus } from '../../engine/lineFocus';
import { sameCallContext, formatObserved } from '../../engine/stepState';

const READ = '#3b82f6', WRITE = '#f59e0b', CHANGED = '#f97316', ROW = '#10b981', COL = '#0ea5e9';
const MAX = 30, GAP = 4, ROW_H = 34;

const short = (value: unknown) => {
  const text = value === null ? '?' : typeof value === 'object' ? JSON.stringify(value) : String(value);
  return text.length > 12 ? text.slice(0, 11) + '…' : text;
};

// A 2D array such as a DP table: the cells the line reads/writes, the row and column the index variables select.
export function MatrixViz({ event, prevEvent, name, code = '', focus }: { event: TraceEvent; prevEvent?: TraceEvent | null; name: string; code?: string; focus?: LineFocus }) {
  const grid = event.variables[name] as unknown[][];
  const rows = grid.slice(0, MAX).map(r => (Array.isArray(r) ? r : []).slice(0, MAX));
  const cols = Math.max(0, ...rows.map(r => r.length));
  const vars = event.variables;
  const index = indexVariables(code, name);
  const rowVars = index.rows.filter(n => Number.isInteger(vars[n]));
  const colVars = index.cols.filter(n => Number.isInteger(vars[n]));
  const refs = (focus?.refs ?? []).filter(r => r.array === name && r.indices.length === 2 && r.inRange);
  const markAt = (r: number, c: number) => refs.find(ref => ref.indices[0] === r && ref.indices[1] === c);
  const before = sameCallContext(event, prevEvent) ? prevEvent!.variables[name] as unknown[][] | undefined : undefined;
  const oldAt = (r: number, c: number) => {
    const old = Array.isArray(before?.[r]) ? before![r][c] : undefined;
    return old !== undefined && JSON.stringify(old) !== JSON.stringify(rows[r][c]) ? old : undefined;
  };

  const W = Math.max(38, ...rows.flat().map(v => v === undefined ? 0 : short(v).length * 7.4 + 14));
  const LEFT = 30 + Math.max(0, ...rowVars.map(n => n.length)) * 8 + 16, TOP = colVars.length ? 48 : 20;
  // From each cell this line reads to the one it fills in.
  const target = refs.find(r => r.access === 'write');
  const centre = ([r, c]: number[]) => ({ x: LEFT + c * (W + GAP) + W / 2, y: TOP + r * (ROW_H + GAP) + ROW_H / 2 });
  const arrows = !target || target.indices.some(i => i >= MAX) ? [] : refs.filter(r => r.access === 'read' && r.indices.join() !== target.indices.join() && r.indices.every(i => i < MAX)).map(r => {
    const a = centre(r.indices), b = centre(target.indices);
    // Stop at the target's border; leave the source from just inside its own.
    const shrink = (k: number) => Math.min(b.x === a.x ? Infinity : (W / 2 - k) / Math.abs(b.x - a.x), b.y === a.y ? Infinity : (ROW_H / 2 - k) / Math.abs(b.y - a.y));
    const s = shrink(9), e = shrink(0);
    return `M${a.x + (b.x - a.x) * s},${a.y + (b.y - a.y) * s} L${b.x - (b.x - a.x) * e},${b.y - (b.y - a.y) * e}`;
  });

  return <div data-var={name} className="p-4 w-full min-w-0">
    <div className="flex flex-wrap items-baseline gap-x-3 mb-2">
      <h3 className="text-base font-semibold">Bảng 2 chiều <span className="font-mono text-[var(--accent)]">{name}</span></h3>
      <span className="text-xs text-[var(--text-secondary)] font-mono">{grid.length} hàng × {cols} cột{grid.length > MAX || cols >= MAX ? ` (hiển thị tối đa ${MAX})` : ''}</span>
    </div>
    {refs.length > 0 && <p className="text-xs mb-2 text-[var(--text-secondary)]">
      Dòng này dùng: {refs.map((r, k) => <span key={k} className="font-mono mr-2" style={{ color: r.access === 'write' ? WRITE : READ }}>{r.text} = {name}[{r.indices[0]}][{r.indices[1]}]{r.access === 'write' ? ' (ghi)' : ` = ${formatObserved(r.value)}`}</span>)}
    </p>}
    <div className="overflow-auto">
      <div className="relative font-mono text-xs" style={{ width: LEFT + cols * (W + GAP), height: TOP + rows.length * (ROW_H + GAP) }}>
        {Array.from({ length: cols }, (_, c) => {
          const here = colVars.filter(n => vars[n] === c);
          return <div key={c} className="absolute flex flex-col items-center justify-end text-[var(--text-secondary)]" style={{ left: LEFT + c * (W + GAP), top: 0, width: W, height: TOP - 4 }}>
            {here.length > 0 && <div data-var={here.join(' ')} className="font-bold leading-tight text-center" style={{ color: COL }}>{here.join(',')}<br />▼</div>}
            {c}
          </div>;
        })}
        {rows.map((row, r) => {
          const here = rowVars.filter(n => vars[n] === r);
          return <div key={r}>
            <div className="absolute flex items-center justify-end pr-1.5 text-[var(--text-secondary)] whitespace-nowrap" style={{ left: 0, top: TOP + r * (ROW_H + GAP), width: LEFT, height: ROW_H }}>
              {here.length > 0 && <span data-var={here.join(' ')} className="font-bold mr-1" style={{ color: ROW }}>{here.join(',')} ▶</span>}{r}
            </div>
            {Array.from({ length: cols }, (_, c) => {
              const mark = markAt(r, c), old = oldAt(r, c);
              const active = here.length > 0 || colVars.some(n => vars[n] === c);
              const color = mark ? (mark.access === 'write' ? WRITE : READ) : old !== undefined ? CHANGED : undefined;
              return <div key={c} title={old !== undefined ? `trước: ${formatObserved(old)}` : formatObserved(row[c])}
                className={`absolute flex items-center justify-center rounded-md border-2 whitespace-nowrap transition-colors duration-300 ${row[c] === undefined ? 'invisible' : ''}`}
                style={{ left: LEFT + c * (W + GAP), top: TOP + r * (ROW_H + GAP), width: W, height: ROW_H, borderColor: color ?? 'var(--border)', background: color ? `color-mix(in srgb, ${color} 18%, var(--bg-panel))` : active ? 'color-mix(in srgb, var(--accent) 6%, var(--bg-panel))' : 'var(--bg-panel)' }}>
                {row[c] === undefined ? '' : short(row[c])}
              </div>;
            })}
          </div>;
        })}
        {arrows.length > 0 && <svg className="absolute inset-0 pointer-events-none" width="100%" height="100%" aria-hidden="true">
          <defs><marker id="dp-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill={READ} /></marker></defs>
          {arrows.map((arrow, k) => <path key={k} d={arrow} fill="none" stroke={READ} strokeWidth="2.5" markerEnd="url(#dp-arrow)" />)}
        </svg>}
      </div>
    </div>
    <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-[11px] text-[var(--text-secondary)]">
      <span><b style={{ color: READ }}>■</b> dòng này đọc</span>
      <span><b style={{ color: WRITE }}>■</b> dòng này ghi</span>
      <span><b style={{ color: CHANGED }}>■</b> vừa đổi ở bước trước</span>
      {arrows.length > 0 && <span><b style={{ color: READ }}>→</b> ô được dùng để tính ô đang ghi</span>}
      {(rowVars.length > 0 || colVars.length > 0) && <span><b style={{ color: ROW }}>▶</b> hàng / <b style={{ color: COL }}>▼</b> cột mà biến chỉ số đang chọn</span>}
    </div>
  </div>;
}
