import { Code, RefreshCw, BookOpen, Bot, ClipboardList, Route, GitBranch } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';
import { Sample } from '../data/samples';
import { useState } from 'react';

interface HeaderProps {
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  onSelectSample: (sample: Sample) => void;
  onOpenExerciseBank: () => void;
  isBackendAvailable: boolean;
  onCheckConnection: () => Promise<boolean>;
  currentCode: string;
  onOpenTutor?: () => void;
  onOpenExam?: () => void;
  onOpenCurriPath?: () => void;
}

export function Header({ theme, toggleTheme, onOpenExerciseBank, isBackendAvailable, onCheckConnection, onOpenTutor, onOpenExam, onOpenCurriPath }: HeaderProps) {
  const [checking, setChecking] = useState(false);

  const handleCheck = async () => {
    setChecking(true);
    await onCheckConnection();
    setChecking(false);
  };

  return (
    <header className="app-header">
      <div className="brand">
        <div className="brand-mark"><Code size={20} /></div>
        <div className="min-w-0">
          <h1>CodeLens</h1>
          <p>Không gian học thuật toán &amp; lộ trình CTĐT</p>
        </div>
      </div>

      {/* Same look for every destination; only the exam, which changes the whole screen, stands out. */}
      <nav className="header-nav" aria-label="Các khu vực">
        <a href="./lo-trinh/" className="nav-link"><Route size={16} aria-hidden="true" />Lộ trình học</a>
        <button onClick={onOpenExerciseBank} className="nav-link"><BookOpen size={16} aria-hidden="true" />Ngân hàng bài tập</button>
        {onOpenTutor && <button onClick={onOpenTutor} className="nav-link"><Bot size={16} aria-hidden="true" />Trợ lý DSA</button>}
        {onOpenCurriPath && <button onClick={onOpenCurriPath} className="nav-link"><GitBranch size={16} aria-hidden="true" />Lộ trình CTĐT</button>}
        {onOpenExam && <button onClick={onOpenExam} className="nav-link nav-cta"><ClipboardList size={16} aria-hidden="true" />Làm bài thi</button>}
      </nav>

      <div className="header-tools">
        <div role="status" title={isBackendAvailable ? 'Đã kết nối máy chủ chạy code' : 'Chưa kết nối máy chủ chạy code'} className={`backend-status ${isBackendAvailable ? 'is-online' : 'is-offline'}`}>
          <span className="backend-dot" aria-hidden="true" />
          <span className={isBackendAvailable ? 'sr-only' : 'header-status'}>{isBackendAvailable ? 'Trực tuyến' : 'Chưa kết nối'}</span>
          {!isBackendAvailable && (
            <button onClick={handleCheck} disabled={checking} className="text-[var(--accent)] disabled:opacity-50" title="Thử kết nối lại" aria-label="Thử kết nối lại">
              <RefreshCw size={14} className={checking ? 'animate-spin' : ''} />
            </button>
          )}
        </div>
        <ThemeToggle theme={theme} toggleTheme={toggleTheme} />
      </div>
    </header>
  );
}
