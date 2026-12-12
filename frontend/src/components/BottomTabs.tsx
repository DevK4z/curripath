import { useState, type ReactNode } from 'react';
import { Splitter, useStoredNumber } from './Splitter';
import { ChevronDown, ChevronUp, Database, Layers, Terminal } from 'lucide-react';
import { TraceEvent, VariableRoleMap, VariableRole } from '../engine/types';
import { VariablePanel } from './VariablePanel';
import { CallStackPanel } from './CallStackPanel';
import { ConsolePanel } from './ConsolePanel';

interface BottomTabsProps {
  event: TraceEvent | null;
  prevEvent?: TraceEvent | null;
  nextEvent?: TraceEvent | null;
  variableRoles: VariableRoleMap;
  onRoleChange: (varName: string, role: VariableRole) => void;
  stdout: string;
  compilationError?: string;
  runtimeError?: string;
  sandboxWarning?: string;
  code: string;
  trace: TraceEvent[];
  step: number;
  frame: number | null;
  onSelectFrame: (index: number | null) => void;
  /** Shares the tab row, so playback controls and the drawer tabs take one line. */
  leading?: ReactNode;
}

type TabType = 'vars' | 'callstack' | 'console';

const TABS: { id: TabType; label: string; icon: ReactNode }[] = [
  { id: 'vars', label: 'Biến', icon: <Database size={15} /> },
  { id: 'callstack', label: 'Call Stack', icon: <Layers size={15} /> },
  { id: 'console', label: 'Console', icon: <Terminal size={15} /> },
];

// The step explanation lives under the visualization, so the drawer keeps only raw data views.
export function BottomTabs({
  event, variableRoles, onRoleChange,
  stdout, compilationError, runtimeError, sandboxWarning, code, trace, step, frame, onSelectFrame, leading
}: BottomTabsProps) {
  const [expanded, setExpanded] = useState(false);
  const [height, setHeight] = useStoredNumber('codelens.drawer', 250, 120, 640);
  const [activeTab, setActiveTab] = useState<TabType>('vars');
  const hasError = !!(compilationError || runtimeError);

  return (
    <div style={expanded ? { height: `min(${height}px, 60dvh)` } : undefined} className="bottom-drawer shrink-0 flex flex-col border-t border-[var(--border)] bg-[var(--bg-panel)] relative z-10">
      {expanded && <Splitter direction="rows" label="Chiều cao bảng bên dưới" value={height} min={120} max={640} step={20} initial={250} onChange={setHeight}
        fromPointer={(_x, y, bar) => bar.parentElement!.getBoundingClientRect().bottom - y} />}
      <div className="drawer-strip">
        {leading}
        <div className="drawer-tabs" role="tablist" aria-label="Bảng dữ liệu">
          {TABS.map(tab => (
            <button
              key={tab.id}
              role="tab"
              aria-selected={expanded && activeTab === tab.id}
              onClick={() => { if (expanded && activeTab === tab.id) setExpanded(false); else { setActiveTab(tab.id); setExpanded(true); } }}
            >
              {tab.icon}
              {tab.label}
              {tab.id === 'console' && hasError && <span className="drawer-dot" aria-label="có lỗi" />}
            </button>
          ))}
          <button onClick={() => setExpanded(value => !value)} aria-expanded={expanded} className="drawer-toggle" aria-label={expanded ? 'Thu gọn bảng dữ liệu' : 'Mở rộng bảng dữ liệu'} title={expanded ? 'Thu gọn' : 'Mở rộng'}>
            {expanded ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
          </button>
        </div>
      </div>
      {expanded && <div className="flex-1 min-h-0 overflow-hidden">
        {activeTab === 'vars' && <VariablePanel event={event} variableRoles={variableRoles} onRoleChange={onRoleChange} code={code} />}
        {activeTab === 'callstack' && <CallStackPanel event={event} code={code} trace={trace} step={step} selected={frame} onSelect={onSelectFrame} />}
        {activeTab === 'console' && (
          <ConsolePanel
            stdout={stdout}
            compilationError={compilationError}
            runtimeError={runtimeError}
            sandboxWarning={sandboxWarning}
          />
        )}
      </div>}
    </div>
  );
}
