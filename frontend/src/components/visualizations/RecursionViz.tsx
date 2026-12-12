import { useEffect, useRef } from 'react';
import type { TraceEvent } from '../../engine/types';
import { callState, runningCall, type CallNode } from '../../engine/callTree';
import { formatObserved } from '../../engine/stepState';
import { useStoredChoice } from '../Splitter';

const MAX_NODES = 150, LEVEL = 74, H = 34;
const RUN = '#10b981', WAIT = '#eab308', DONE = '#64748b';

const label = (node: CallNode) => {
  const text = `${node.func}(${Object.values(node.params).map(v => { const s = v === null ? '?' : formatObserved(v); return s.length > 8 ? `${s.slice(0, 7)}…` : s; }).join(', ')})`;
  return text.length > 26 ? `${text.slice(0, 25)}…` : text;
};

function CallTreeView({ nodes, step }: { nodes: CallNode[]; step: number }) {
  const scroller = useRef<HTMLDivElement>(null);
  const shown = nodes.slice(0, MAX_NODES), ids = new Set(shown.map(n => n.id));
  // Places come from the whole tree, so nodes never move while the program runs.
  const slot = Math.max(64, ...shown.map(n => label(n).length * 7.4 + 18)) + 14;
  const x = new Map<number, number>();
  let leaves = 0;
  for (let i = shown.length - 1; i >= 0; i--) x.set(shown[i].id, 0);
  const place = (node: CallNode): number => {
    const kids = node.children.filter(id => ids.has(id)).map(id => place(nodes[id]));
    const at = kids.length ? (kids[0] + kids[kids.length - 1]) / 2 : leaves++ * slot + slot / 2;
    x.set(node.id, at);
    return at;
  };
  for (const root of shown.filter(n => n.parent === null)) place(root);
  const y = (n: CallNode) => 8 + n.depth * LEVEL + H / 2;
  const width = Math.max(1, leaves) * slot, height = (Math.max(0, ...shown.map(n => n.depth)) + 1) * LEVEL - LEVEL + H + 16;
  const running = runningCall(nodes, step), runningX = running === undefined ? undefined : x.get(running);
  useEffect(() => {
    const box = scroller.current;
    if (box && runningX !== undefined && box.scrollWidth > box.clientWidth) box.scrollLeft = runningX - box.clientWidth / 2;
  }, [runningX]);
  const entered = shown.filter(n => n.enter <= step);
  const valueOf = (n: CallNode) => n.value !== undefined && n.valueStep !== undefined && step >= n.valueStep ? formatObserved(n.value) : undefined;
  return <>
    <div ref={scroller} className="overflow-x-auto">
      <svg width={width} height={height} className="block mx-auto" role="img" aria-label={`Cây đệ quy: đã có ${entered.length} lời gọi`}>
        {entered.map(n => {
          const parent = n.parent === null ? undefined : nodes[n.parent];
          if (!parent || !ids.has(parent.id)) return null;
          const state = callState(n, step, running), value = valueOf(n), just = value !== undefined && n.valueStep === step;
          const x1 = x.get(parent.id)!, y1 = y(parent) + H / 2, x2 = x.get(n.id)!, y2 = y(n) - H / 2;
          const color = just ? RUN : state === 'done' ? DONE : 'var(--accent)';
          return <g key={n.id}>
            <path d={`M${x2},${y2} L${x1},${y1}`} stroke={color} strokeWidth={just ? 3.5 : 1.8} className={just ? 'flow-up' : undefined} strokeOpacity={state === 'done' && !just ? 0.6 : 1} />
            {value !== undefined && <text x={(x1 + x2) / 2 + (x2 < x1 - 1 ? -9 : 9)} y={(y1 + y2) / 2 + 4} textAnchor={x2 < x1 - 1 ? 'end' : 'start'} fontSize="12" fontWeight="700" fontFamily="ui-monospace,monospace" fill={just ? RUN : 'var(--text-primary)'}>↑ {value.length > 10 ? `${value.slice(0, 9)}…` : value}</text>}
          </g>;
        })}
        {entered.map(n => {
          const state = callState(n, step, running), color = state === 'running' ? RUN : state === 'waiting' ? WAIT : DONE, w = slot - 14;
          return <g key={n.id} opacity={state === 'done' ? 0.75 : 1}>
            <title>{`${label(n)} — ${state === 'running' ? 'đang chạy' : state === 'waiting' ? 'chờ lời gọi con' : 'đã xong'}`}</title>
            <rect x={x.get(n.id)! - w / 2} y={y(n) - H / 2} width={w} height={H} rx="9" fill={`color-mix(in srgb, ${color} ${state === 'running' ? 24 : 10}%, var(--bg-panel))`} stroke={color} strokeWidth={state === 'running' ? 3 : 1.6} />
            <text x={x.get(n.id)!} y={y(n) + 5} textAnchor="middle" fontSize="12.5" fontWeight={state === 'running' ? 700 : 500} fontFamily="ui-monospace,monospace" fill="var(--text-primary)">{label(n)}</text>
          </g>;
        })}
      </svg>
    </div>
    <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-[11px] text-[var(--text-secondary)]" aria-label="Chú thích màu">
      <span><b style={{ color: RUN }}>■</b> đang chạy</span><span><b style={{ color: WAIT }}>■</b> chờ lời gọi con</span><span><b style={{ color: DONE }}>■</b> đã xong</span>
      <span><b>↑</b> giá trị trả về cho nơi gọi</span>
      {nodes.length > MAX_NODES && <span>Chỉ vẽ {MAX_NODES}/{nodes.length} lời gọi đầu tiên.</span>}
    </div>
  </>;
}

function CallChain({ event }: { event: TraceEvent }) {
  return <>
    <p className="text-xs text-[var(--text-secondary)] mb-3">Thứ tự #1 → #{event.callStack.length}: hàm gọi → hàm hiện tại. Chỉ hiển thị các lời gọi còn trong ngăn xếp.</p>
    <ol className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-2">
      {event.callStack.map((frame, index) => {
        const active = index === event.callStack.length - 1;
        return <li key={frame.id ?? index} className={`rounded-lg border p-3 min-w-0 ${active ? 'border-emerald-400 bg-emerald-500/10' : 'border-[var(--border)] bg-[var(--bg-panel)]'}`}>
          <div className="flex flex-wrap gap-2 justify-between text-xs mb-1">
            <span>#{index + 1} · Dòng {frame.line}</span>
            <span className={active ? 'text-emerald-600 dark:text-emerald-400' : 'text-[var(--text-secondary)]'}>{active ? 'ĐANG Ở ĐÂY' : 'CHỜ LỜI GỌI CON'}</span>
          </div>
          <div className="font-mono text-sm break-words font-semibold">{frame.func}</div>
          <div className="font-mono text-xs break-words mt-1">
            {frame.params === undefined ? 'Bản ghi chưa cung cấp tham số của frame này.' : Object.keys(frame.params).length ? Object.entries(frame.params).map(([key,value]) => `${key} = ${formatObserved(value)}`).join('; ') : 'Không có tham số được ghi nhận.'}
          </div>
          {frame.returnValue !== undefined && <p className="text-xs mt-1">Giá trị trả về được ghi nhận: {formatObserved(frame.returnValue)}</p>}
        </li>;
      })}
    </ol>
  </>;
}

export function RecursionViz({ event, nodes, step }: { event: TraceEvent; nodes: CallNode[]; step: number }) {
  const [mode, setMode] = useStoredChoice('codelens.callView', 'tree', ['tree', 'chain']);
  if (!event.callStack.length) return null;
  return <section className="p-4 w-full min-w-0" aria-label={mode === 'tree' ? 'Cây đệ quy' : 'Chuỗi lời gọi đang hoạt động'}>
    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
      <h3 className="font-semibold">{mode === 'tree' ? 'Cây lời gọi' : 'Chuỗi lời gọi'} <span className="text-xs font-normal text-[var(--text-secondary)]">· ngăn xếp {event.callStack.length} frame</span></h3>
      <div className="view-toggle" role="group" aria-label="Cách xem lời gọi">
        <button aria-pressed={mode === 'tree'} onClick={() => setMode('tree')}>Cây đệ quy</button>
        <button aria-pressed={mode === 'chain'} onClick={() => setMode('chain')}>Ngăn xếp</button>
      </div>
    </div>
    {mode === 'tree' ? <CallTreeView nodes={nodes} step={step} /> : <CallChain event={event} />}
  </section>;
}
