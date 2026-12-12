import { formatObserved } from '../engine/stepState';
import { frameLine, frameVariables } from '../engine/traceFacts';
import { TraceEvent } from '../engine/types';

interface CallStackPanelProps {
  event: TraceEvent | null;
  trace?: TraceEvent[];
  step?: number;
  code?: string;
  /** Frame whose variables are open, counted from main = 0. */
  selected?: number | null;
  onSelect?: (index: number | null) => void;
}

export function CallStackPanel({ event, trace = [], step = 0, code = '', selected = null, onSelect }: CallStackPanelProps) {
  if (!event) return <div className="p-4 text-[var(--text-secondary)]">Chưa có dữ liệu. Hãy chạy chương trình.</div>;
  const depth = event.callStack.length;
  if (depth === 0) return <div className="p-4 text-[var(--text-secondary)]">Call stack rỗng.</div>;

  return (
    <div className="overflow-auto h-full p-0">
      <table className="w-full text-sm text-left">
        <thead className="text-xs uppercase bg-[var(--bg-secondary)] sticky top-0 border-b border-[var(--border)] shadow-sm">
          <tr>
            <th className="px-4 py-2 font-medium">Hàm</th>
            <th className="px-4 py-2 font-medium">Tham số</th>
            <th className="px-4 py-2 font-medium">Dòng</th>
          </tr>
        </thead>
        <tbody>
          {/* Most recent call on top. */}
          {event.callStack.map((frame, index) => ({ frame, index })).reverse().flatMap(({ frame, index }) => {
            const isTop = index === depth - 1, open = selected === index, line = frameLine(trace, step, index, code) ?? frame.line;
            const locals = open ? Object.entries((isTop ? event.variables : frameVariables(trace, step, index)) ?? {}) : [];
            const rows = [
              <tr key={index} className={`border-b border-[var(--border)] ${open ? 'bg-amber-500/10' : isTop ? 'bg-indigo-500/10' : ''}`}>
                <td className="px-4 py-2 font-mono font-medium">
                  <button className="flex items-center gap-2 text-left" aria-expanded={open} onClick={() => onSelect?.(open ? null : index)} title="Xem biến của lời gọi này và dòng nó đang dừng">
                    <span aria-hidden="true" className="text-[var(--text-secondary)]">{open ? '▾' : '▸'}</span>{frame.func}
                    {isTop && <span className="px-1.5 py-0.5 rounded text-[10px] bg-[#6557d9] text-white">HIỆN TẠI</span>}
                  </button>
                </td>
                <td className="px-4 py-2 font-mono text-[var(--text-secondary)]">
                  {frame.params ? Object.entries(frame.params).map(([k, v]) => `${k}=${formatObserved(v)}`).join(', ') : '-'}
                </td>
                <td className="px-4 py-2 font-mono text-[var(--text-secondary)]">{line}</td>
              </tr>,
            ];
            if (open) rows.push(
              <tr key={`${index}-locals`} className="border-b border-[var(--border)]"><td colSpan={3} className="px-4 py-2 text-xs">
                {locals.length > 0
                  ? <div className="flex flex-wrap gap-1.5">{locals.map(([name, value]) => <span key={name} className="font-mono rounded border border-[var(--border)] px-2 py-1 bg-[var(--bg-primary)] break-all">{name} = {formatObserved(value)}</span>)}</div>
                  : <span className="text-[var(--text-secondary)]">Bản ghi không có biến nào của lời gọi này.</span>}
                {!isTop && <p className="mt-1 text-[var(--text-secondary)]">Lời gọi này đang chờ ở dòng {line}; biến là giá trị lúc nó tạm dừng.</p>}
              </td></tr>,
            );
            return rows;
          })}
        </tbody>
      </table>
    </div>
  );
}
