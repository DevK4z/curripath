import { useEffect, useRef, useState } from 'react';
import Editor, { useMonaco } from '@monaco-editor/react';

interface CodeEditorProps {
  code: string;
  onChange: (code: string) => void;
  theme: 'dark' | 'light';
  currentLine?: number;
  executionStep?: number;
  error?: string | null;
  /** Mã ngôn ngữ Monaco; mặc định cpp. */
  language?: string;
  /** Line of a waiting call picked in the Call Stack tab. */
  frameLine?: number;
  /** Variable to mark everywhere in the code. */
  highlightName?: string;
  onHoverName?: (name: string | undefined) => void;
  /** A click on a line number. */
  onLineNumber?: (line: number) => void;
}

export function CodeEditor({ code, onChange, theme, currentLine, executionStep, error: _error, language = 'cpp', frameLine, highlightName, onHoverName, onLineNumber }: CodeEditorProps) {
  const monaco = useMonaco();
  const editorRef = useRef<any>(null);
  const [followStep, setFollowStep] = useState(true);
  const decorationsCollectionRef = useRef<any>(null);
  const linksRef = useRef<any>(null);
  // Monaco keeps the handlers from its first mount; these reach the latest props.
  const handlers = useRef({ onHoverName, onLineNumber });
  handlers.current = { onHoverName, onLineNumber };

  useEffect(() => {
    const model = editorRef.current?.getModel();
    if (!monaco || !linksRef.current || !model) return;
    const marks = highlightName && /^\w+$/.test(highlightName)
      ? model.findMatches(`\\b${highlightName}\\b`, false, true, true, null, false, 200).map((m: any) => ({ range: m.range, options: { inlineClassName: 'linked-name' } }))
      : [];
    if (frameLine && frameLine <= model.getLineCount()) {
      marks.push({ range: new monaco.Range(frameLine, 1, frameLine, 1), options: { isWholeLine: true, className: 'frame-line' } });
      editorRef.current.revealLineInCenterIfOutsideViewport(frameLine);
    }
    linksRef.current.set(marks);
  }, [monaco, frameLine, highlightName, code]);

  useEffect(() => {
    if (monaco && decorationsCollectionRef.current) {
      // A trace can outlive an edit that shortened the code.
      const lineCount = editorRef.current?.getModel()?.getLineCount() ?? 0;
      if (currentLine && currentLine <= lineCount) {
        decorationsCollectionRef.current.set([{
          range: new monaco.Range(currentLine, 1, currentLine, 1),
          options: {
            isWholeLine: true,
            className: 'highlight-line',
          }
        }]);
        if (followStep) editorRef.current?.revealLineInCenterIfOutsideViewport(currentLine);
      } else {
        decorationsCollectionRef.current.set([]);
      }
    }
  }, [monaco, currentLine, executionStep, followStep]);

  const handleEditorDidMount = (editor: any, api: any) => {
    editorRef.current = editor;
    decorationsCollectionRef.current = editor.createDecorationsCollection(currentLine ? [{
      range: new api.Range(currentLine, 1, currentLine, 1),
      options: { isWholeLine: true, className: 'highlight-line' }
    }] : []);
    linksRef.current = editor.createDecorationsCollection([]);
    editor.onMouseMove((e: any) => {
      const word = e.target.type === api.editor.MouseTargetType.CONTENT_TEXT && e.target.position ? editor.getModel()?.getWordAtPosition(e.target.position)?.word : undefined;
      handlers.current.onHoverName?.(word);
    });
    editor.onMouseLeave(() => handlers.current.onHoverName?.(undefined));
    editor.onMouseDown((e: any) => {
      if (e.target.type === api.editor.MouseTargetType.GUTTER_LINE_NUMBERS && e.target.position) handlers.current.onLineNumber?.(e.target.position.lineNumber);
    });
    if (currentLine && followStep) editor.revealLineInCenterIfOutsideViewport(currentLine);
  };

  return (
    <div className="h-full w-full panel flex flex-col relative border-none rounded-none border-b border-[var(--border)] bg-transparent">
      <label className="flex items-center gap-2 px-3 py-1 text-xs text-[var(--text-secondary)] shrink-0">
        <input type="checkbox" checked={followStep} onChange={event => setFollowStep(event.target.checked)} />
        Tự cuộn theo bước chạy
        {onLineNumber && <span className="ml-auto hidden sm:inline">Bấm số dòng để chạy tới dòng đó</span>}
      </label>
      <div className={`flex-1 min-h-0 ${onLineNumber ? 'run-to-line' : ''}`}>
        <Editor
          height="100%"
          language={language}
          theme={theme === 'dark' ? 'vs-dark' : 'light'}
          value={code}
          onChange={(val) => onChange(val || '')}
          options={{
            minimap: { enabled: false },
            fontSize: 14,
            wordWrap: 'off',
            scrollBeyondLastLine: false,
            lineNumbers: 'on',
            readOnly: false,
            // Monaco 0.55's EditContext input calls Range.setEnd with unchecked offsets and throws
            // IndexSizeError; the classic textarea input has no such path.
            editContext: false
          }}
          onMount={handleEditorDidMount}
        />
      </div>
    </div>
  );
}

