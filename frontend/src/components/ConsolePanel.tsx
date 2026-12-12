interface ConsolePanelProps {
  stdout: string;
  compilationError?: string;
  runtimeError?: string;
  sandboxWarning?: string;
}

export function ConsolePanel({ stdout, compilationError, runtimeError, sandboxWarning }: ConsolePanelProps) {
  const hasAnyContent = stdout || compilationError || runtimeError || sandboxWarning;

  return (
    <div className="console-panel h-full w-full p-4 overflow-auto font-mono text-sm leading-relaxed">
      {sandboxWarning && (
        <div role="note" className="notice-amber mb-2 border-l-4 rounded px-3 py-2">
          ⚠️ {sandboxWarning}
        </div>
      )}
      {stdout && (
        <div className="whitespace-pre-wrap mb-2">{stdout}</div>
      )}
      {compilationError && (
        <div className="console-error whitespace-pre-wrap mb-2">
          Lỗi biên dịch:
          {'\n'}{compilationError}
        </div>
      )}
      {runtimeError && (
        <div className="console-error whitespace-pre-wrap mb-2">
          Lỗi runtime:
          {'\n'}{runtimeError}
        </div>
      )}
      {!hasAnyContent && (
        <div className="whitespace-pre-wrap">
          <span className="text-[var(--text-secondary)] italic">Không có dữ liệu đầu ra.</span>
        </div>
      )}
    </div>
  );
}
