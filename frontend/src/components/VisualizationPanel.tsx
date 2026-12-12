import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Maximize2, Minimize2, Minus, Plus, Scan } from 'lucide-react';
import { TraceEvent, VariableRoleMap } from '../engine/types';
import { indexable, lineFocus } from '../engine/lineFocus';
import { ArrayViz } from './visualizations/ArrayViz';
import { MatrixViz } from './visualizations/MatrixViz';
import { HeapViz } from './visualizations/HeapViz';
import { layoutHeap } from '../engine/heap';
import { StepStatePanel } from './StepStatePanel';
import { ContainerViz } from './visualizations/ContainerViz';
import { GraphViz } from './visualizations/GraphViz';
import { buildCallTree } from '../engine/callTree';
import { layoutGraph } from '../engine/graph';
import { recursiveFunctions } from '../engine/insight';
import { detectStructures, isContainer, structureOf } from '../engine/structures';
import type { StepFacts } from '../engine/traceFacts';
import { RecursionViz } from './visualizations/RecursionViz';

interface VisualizationPanelProps {
  event: TraceEvent | null;
  variableRoles: VariableRoleMap;
  isDemo?: boolean;
  prevEvent?: TraceEvent | null;
  nextEvent?: TraceEvent | null;
  code?: string;
  focusMode?: boolean;
  onToggleFocus?: () => void;
  trace?: TraceEvent[];
  step?: number;
  facts?: StepFacts[];
  /** Variable pointed at in the code or here; marked in both. */
  hoverName?: string;
  onHoverName?: (name: string | undefined) => void;
}

const NO_TRACE: TraceEvent[] = [];
const ZOOMS = [0.5, 0.67, 0.8, 1, 1.25, 1.5, 2, 2.5];
const nearestScroller = (from: Element | null, axis: 'x' | 'y') => {
  for (let el = from; el; el = el.parentElement) {
    const style = getComputedStyle(el);
    if (/auto|scroll/.test(axis === 'x' ? style.overflowX : style.overflowY) && (axis === 'x' ? el.scrollWidth > el.clientWidth + 1 : el.scrollHeight > el.clientHeight + 1)) return el;
  }
  return null;
};
const isMatrix = (value: unknown) => Array.isArray(value) && value.length > 0 && value.every(Array.isArray);

export function VisualizationPanel({ event, variableRoles, isDemo, prevEvent, nextEvent, code = '', focusMode, onToggleFocus, trace = NO_TRACE, step = 0, facts, hoverName, onHoverName }: VisualizationPanelProps) {
  const [zoom, setZoom] = useState(1);
  const canvas = useRef<HTMLDivElement>(null);
  const zoomBy = (direction: 1 | -1) => setZoom(z => direction > 0 ? ZOOMS.find(x => x > z + 0.01) ?? z : [...ZOOMS].reverse().find(x => x < z - 0.01) ?? z);
  const resetView = () => {
    setZoom(1);
    canvas.current?.scrollTo?.(0, 0);
    canvas.current?.querySelectorAll('.overflow-x-auto, .overflow-auto').forEach(el => { el.scrollLeft = 0; el.scrollTop = 0; });
  };
  useEffect(() => {
    const el = canvas.current;
    const wheel = (e: WheelEvent) => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoomBy(e.deltaY < 0 ? 1 : -1); } };
    el?.addEventListener('wheel', wheel, { passive: false });
    return () => el?.removeEventListener('wheel', wheel);
  }, []);
  // Drag with the mouse to move around; touch already scrolls.
  const startPan = (down: ReactPointerEvent) => {
    const target = down.target as Element;
    if (down.pointerType !== 'mouse' || down.button !== 0 || target.closest('button,select,input,a,label,summary')) return;
    const sideways = nearestScroller(target, 'x'), upright = nearestScroller(target, 'y');
    if (!sideways && !upright) return;
    let { clientX, clientY } = down;
    down.preventDefault(); // no text selection while dragging
    const move = (e: PointerEvent) => {
      if (sideways) sideways.scrollLeft -= e.clientX - clientX;
      if (upright) upright.scrollTop -= e.clientY - clientY;
      ({ clientX, clientY } = e);
    };
    const stop = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', stop); window.removeEventListener('pointercancel', stop); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', stop); window.addEventListener('pointercancel', stop);
  };
  // Mark what is drawn for the variable being pointed at (after every render, which may redraw it).
  useEffect(() => {
    const root = canvas.current;
    root?.querySelectorAll('.var-hover').forEach(el => el.classList.remove('var-hover'));
    if (hoverName && /^\w+$/.test(hoverName)) root?.querySelectorAll(`[data-var~="${hoverName}"]`).forEach(el => el.classList.add('var-hover'));
  });
  const [selectedArray, setSelectedArray] = useState('');
  const focus = event ? lineFocus(event, nextEvent, code) : undefined;
  const detected = useMemo(() => detectStructures(code), [code]);
  const calls = useMemo(() => buildCallTree(trace, code), [trace, code]);
  const recursive = useMemo(() => recursiveFunctions(code), [code]);
  const kindOf = (name: string) => structureOf(name, detected, variableRoles);
  const containers = Object.keys(event?.variables ?? {}).filter(name => {
    const value = event?.variables[name];
    return isContainer(kindOf(name)?.kind) && (Array.isArray(value) || (value !== null && typeof value === 'object'));
  });
  const graph = useMemo(() => event ? layoutGraph(event, containers.filter(n => ['queue', 'stack', 'priority-queue', 'deque'].includes(kindOf(n)!.kind))) : undefined, [event, variableRoles, detected]); // eslint-disable-line react-hooks/exhaustive-deps
  // Strings count as arrays only when the code indexes them, e.g. s[i].
  const arrays = Object.keys(event?.variables ?? {}).filter(name => !containers.includes(name)).filter(name => Array.isArray(event?.variables[name])
    || (indexable(event?.variables[name]) && new RegExp(`\\b${name}\\s*\\[`).test(code)));
  // Show the array the current line works on unless the learner picked one.
  const lineArray = focus?.refs.find(r => arrays.includes(r.array) && r.array !== graph?.name)?.array;
  const arrayName = arrays.includes(selectedArray) ? selectedArray : lineArray ?? arrays.find(name => name !== graph?.name && isMatrix(event?.variables[name])) ?? arrays.find(name => name !== graph?.name) ?? arrays[0];
  const hasArray = arrays.length > 0;
  const heapView = event ? layoutHeap(event.heap, event.variables, prevEvent?.heap) : undefined;
  // A lone main frame says nothing; the call chain matters once a function is called.
  const entered = calls.filter(node => node.enter <= step);
  const hasRecursion = event && (event.callStack.length > 1 || (event.callStack.length > 0 && entered.some(node => recursive.has(node.func))));

  return (
    <div className="h-full w-full panel rounded-none border-none border-l border-b border-[var(--border)] flex flex-col relative bg-[var(--bg-panel)] overflow-hidden">
      <div className="p-2 border-b border-[var(--border)] flex justify-between items-center bg-[var(--bg-secondary)]">
        <h2 className="font-semibold text-sm">Trực quan hóa</h2>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {event && <div className="view-toggle" role="group" aria-label="Thu phóng">
            <button onClick={() => zoomBy(-1)} disabled={zoom <= ZOOMS[0]} title="Thu nhỏ (Ctrl + lăn chuột)" aria-label="Thu nhỏ"><Minus size={14} /></button>
            <button onClick={resetView} title="Về cỡ 100% và đầu khung. Kéo chuột trong khung để di chuyển." aria-label="Đặt lại khung nhìn"><Scan size={14} className="inline mr-1" />{Math.round(zoom * 100)}%</button>
            <button onClick={() => zoomBy(1)} disabled={zoom >= ZOOMS[ZOOMS.length - 1]} title="Phóng to (Ctrl + lăn chuột)" aria-label="Phóng to"><Plus size={14} /></button>
          </div>}
          {isDemo && <span className="notice-amber text-[10px] px-2 py-1 rounded font-bold uppercase">Bản ghi bài mẫu</span>}
          {onToggleFocus && <button className="viz-tool" aria-pressed={!!focusMode} onClick={onToggleFocus} title={focusMode ? 'Thoát toàn màn hình (Esc)' : 'Phóng to khung trực quan hóa'}>
            {focusMode ? <Minimize2 size={15} /> : <Maximize2 size={15} />}<span>{focusMode ? 'Thoát' : 'Toàn màn hình'}</span>
          </button>}
        </div>
      </div>
      <div ref={canvas} className={`viz-canvas flex-1 min-h-0 overflow-auto bg-[var(--bg-primary)] ${event ? 'cursor-grab active:cursor-grabbing' : ''}`} onPointerDown={startPan}
        onMouseOver={e => onHoverName?.((e.target as Element).closest('[data-var]')?.getAttribute('data-var')?.split(' ')[0])} onMouseLeave={() => onHoverName?.(undefined)}>
        {!event ? (
          <div className="empty-workspace visualization-empty">
            <div className="array-preview" aria-hidden="true">{[4, 1, 7, 3, 5].map((n, i) => <span key={i} style={{height: `${28+n*8}px`}}>{n}</span>)}</div>
            <p className="eyebrow">KHÁM PHÁ TỪNG BƯỚC</p>
            <h3 className="text-xl font-bold mb-2">Nhìn thấy cách code hoạt động</h3>
            <p className="max-w-md">
              Viết mã C++ ở trình soạn thảo bên trái, nhập dữ liệu đầu vào và nhấn <strong>Chạy</strong> để xem quá trình thực thi từng bước.
            </p>
          </div>
        ) : event.event === 'stdout' && event.callStack.length === 0 ? (
          <div className="p-4">
            <h3 className="font-semibold mb-2">Đầu ra chương trình (stdout)</h3>
            <pre className="whitespace-pre-wrap break-words font-mono text-sm">{event.stdout || '(Không có đầu ra)'}</pre>
            <p className="text-sm text-[var(--text-secondary)] mt-3">Bước này ghi nhận đầu ra cuối bản ghi, không phải một dòng code đang chạy. Nhấn “Bước trước” để xem trạng thái biến cuối cùng đã quan sát.</p>
          </div>
        ) : (
          <div className="flex flex-col min-h-full" style={{ zoom }}>
            <StepStatePanel event={event} previous={prevEvent} code={code} />
            {heapView && <div className="border-b border-[var(--border)]"><HeapViz view={heapView} /></div>}
            {graph && <div className="border-b border-[var(--border)]"><GraphViz view={graph} /></div>}
            {containers.length > 0 && <div className="border-b border-[var(--border)] flex flex-wrap items-start">{containers.map(name => <ContainerViz key={name} name={name} structure={kindOf(name)!} event={event} prevEvent={prevEvent} />)}</div>}
            {hasArray && <div className="border-b border-[var(--border)]">
              {arrays.length > 1 && <label className="flex gap-2 items-center px-4 pt-3 text-sm">Mảng đang xem
                <select aria-label="Mảng đang xem" value={arrayName} onChange={e => setSelectedArray(e.target.value)} className="rounded p-1 border border-[var(--border)] bg-[var(--bg-panel)]">
                  {arrays.map(name => <option key={name} value={name}>{name}</option>)}
                </select>
              </label>}
              {isMatrix(event.variables[arrayName])
                ? <MatrixViz name={arrayName} event={event} prevEvent={prevEvent} code={code} focus={focus} />
                : <ArrayViz arrayName={arrayName} prevEvent={prevEvent} event={event} variableRoles={variableRoles} code={code} focus={focus} swap={facts?.[step]?.swap} fixedSize={kindOf(arrayName)?.kind === 'array' || (detected[arrayName]?.kind === 'array')} />}</div>}
            {hasRecursion && <div><RecursionViz event={event} nodes={calls} step={step} /></div>}
            {!hasArray && !hasRecursion && !heapView && !graph && !containers.length && (
              <div className="h-full flex flex-col items-center justify-center p-8 text-[var(--text-secondary)]">
                <p>Không có cấu trúc dữ liệu đặc biệt nào được thiết lập.</p>
                <p className="text-sm mt-2">Chỉ định vai trò "Mảng" cho biến trong tab <strong>Biến</strong> để xem trực quan hóa.</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

