import type { ReactNode } from 'react';
import { Play, Pause, SkipBack, SkipForward, RotateCcw, Loader2, Redo2 } from 'lucide-react';
import { TimelineMarks } from './TimelineMarks';
import type { StepFacts } from '../engine/traceFacts';

interface ControlBarProps {
  hideRun?: boolean;
  onRun: () => void;
  isLoading: boolean;
  isPlaying: boolean;
  togglePlay: () => void;
  onNext: () => void;
  onPrev: () => void;
  onReset: () => void;
  currentStep: number;
  totalSteps: number;
  onSeek: (step: number) => void;
  speed: number;
  onSpeedChange: (speed: number) => void;
  hasTrace: boolean;
  onStepOver: () => void;
  facts: StepFacts[];
  /** Offered only when the run reads input. */
  skipInput?: boolean;
  onSkipInput: (skip: boolean) => void;
  notice?: string;
  /** Shown next to the step counter, e.g. why the run has this many steps. */
  info?: ReactNode;
}

const SPEEDS = [0.25, 0.5, 1, 2, 4];

/** One compact row: playback buttons, step counter, timeline, speed and input skipping. */
export function ControlBar({
  hideRun, onRun, isLoading, isPlaying, togglePlay, onNext, onPrev, onReset,
  currentStep, totalSteps, onSeek, speed, onSpeedChange, hasTrace, onStepOver, facts, skipInput, onSkipInput, notice, info
}: ControlBarProps) {
  const atEnd = currentStep === totalSteps - 1;
  return (
    <div className="control-bar">
      {!hideRun && <button onClick={onRun} disabled={isLoading} className="run-button">
        {isLoading ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} />}
        Chạy
      </button>}

      <div className="control-buttons">
        <button onClick={onReset} disabled={!hasTrace} title="Đặt lại (R)" aria-label="Đặt lại"><RotateCcw size={18} /></button>
        <button onClick={onPrev} disabled={!hasTrace || currentStep === 0} title="Bước trước (←)" aria-label="Bước trước"><SkipBack size={18} /></button>
        <button onClick={togglePlay} disabled={!hasTrace || atEnd} className="control-play" title={isPlaying ? 'Tạm dừng (Space)' : 'Phát (Space)'} aria-label={isPlaying ? 'Tạm dừng' : 'Phát'}>
          {isPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
        </button>
        <button onClick={onNext} disabled={!hasTrace || atEnd} title="Bước tiếp (→)" aria-label="Bước tiếp"><SkipForward size={18} /></button>
        <button onClick={onStepOver} disabled={!hasTrace || atEnd} title="Bước qua: chạy hết lời gọi hàm hoặc vòng lặp ở dòng này (O)" aria-label="Bước qua"><Redo2 size={18} /></button>
      </div>

      <span className="control-step">
        Bước <b>{hasTrace ? currentStep + 1 : 0}</b> / {totalSteps}
        {info}
      </span>

      <div className="control-timeline">
        <input
          aria-label="Bước thực thi"
          type="range"
          min={0}
          max={Math.max(0, totalSteps - 1)}
          value={currentStep}
          onChange={(e) => onSeek(parseInt(e.target.value))}
          disabled={!hasTrace}
          className="w-full cursor-pointer accent-[var(--accent)]"
        />
        {hasTrace && <TimelineMarks facts={facts} legend={false} />}
      </div>

      <label className="control-speed" title="Tốc độ phát">
        <span className="sr-only">Tốc độ phát</span>
        <select aria-label="Tốc độ phát" value={speed} disabled={!hasTrace} onChange={e => onSpeedChange(Number(e.target.value))}>
          {SPEEDS.map(s => <option key={s} value={s}>{s}x</option>)}
        </select>
      </label>
      {hasTrace && skipInput !== undefined && <label className="control-skip" title="Nút Bước tiếp và Phát sẽ lướt qua các dòng chỉ đọc dữ liệu nhập (cin)">
        <input type="checkbox" checked={skipInput} onChange={e => onSkipInput(e.target.checked)} /> Bỏ qua cin
      </label>}
      {notice && <span role="status" className="notice-amber text-xs px-2 py-1 rounded">{notice}</span>}
    </div>
  );
}
