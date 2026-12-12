import { useMemo } from 'react';
import { Info } from 'lucide-react';
import type { TraceEvent } from '../engine/types';
import type { StepFacts } from '../engine/traceFacts';
import { summarizeTrace } from '../engine/traceSummary';
import { TimelineLegend } from './TimelineMarks';

/** Small ⓘ next to the step counter: why the run has this many steps and what the timeline dots mean. */
export function TraceSummary({ trace, facts }: { trace: TraceEvent[]; facts?: StepFacts[] }) {
  const summary = useMemo(() => summarizeTrace(trace), [trace]);
  if (!trace.length) return null;
  return <details className="trace-info">
    <summary aria-label={`Vì sao có ${summary.total} bước?`} title={`Vì sao có ${summary.total} bước?`}><Info size={14} aria-hidden="true" /></summary>
    <div className="trace-info-pop" role="note">
      <p className="font-semibold text-[var(--text-primary)]">Vì sao có {summary.total} bước?</p>
      <p>{summary.sourceStops} điểm dừng trên {summary.uniqueLines} dòng code khác nhau; {summary.outputRecords} bản ghi đầu ra{summary.otherRecords > 0 ? `; ${summary.otherRecords} sự kiện khác` : ''}.</p>
      <p>Mỗi lần quay lại dòng trong vòng lặp hoặc đệ quy có thể tạo thêm điểm dừng. Số bước này không phải số phần tử input, số phép toán hay độ phức tạp thuật toán.</p>
      {summary.frequentLines.length > 0 && <p>Các dòng được ghi nhận nhiều nhất: {summary.frequentLines.map(([line, count]) => `dòng ${line}: ${count} lần`).join('; ')}.</p>}
      <p>Bản ghi giữ các lần lặp kể cả khi biến hiển thị chưa đổi. Nếu có thông báo giới hạn hoặc lỗi, đây chỉ là phần đã thu thập.</p>
      {facts && facts.length > 1 && <div className="pt-2 border-t border-[var(--border)]">
        <p className="font-semibold text-[var(--text-primary)] mb-1">Chấm màu dưới thanh bước</p>
        <TimelineLegend facts={facts} />
      </div>}
    </div>
  </details>;
}
