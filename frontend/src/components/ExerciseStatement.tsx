import type { ReactNode } from 'react';
import type { ExerciseItem } from '../data/exercises';
import { EXERCISE_PROBLEMS } from '../data/exerciseProblems';
import { EXERCISE_SOLUTIONS } from '../data/exerciseSolutions';

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section>
    <h4 className="font-semibold text-[var(--text-primary)]">{title}</h4>
    {children}
  </section>
);

const block = 'mt-1 p-2 rounded border border-[var(--border)] bg-[var(--bg-primary)] text-[var(--text-primary)] font-mono text-xs overflow-x-auto whitespace-pre max-h-48 overflow-y-auto';

// Problems that contain a drawing, table or code need fixed-width characters to line up.
const needsMonospace = (paragraph: string) => /\S {2,}\S|^ {2,}\S/m.test(paragraph);

/** The whole problem, readable and solvable without the lecture slides. */
export function ExerciseStatement({ exercise, onUseInput, wide = false }: { exercise: ExerciseItem; onUseInput?: (stdin: string) => void; wide?: boolean }) {
  const problem = EXERCISE_PROBLEMS[exercise.id];
  const solution = EXERCISE_SOLUTIONS[exercise.id];
  if (!problem) return <p className="whitespace-pre-wrap">{[exercise.statement, exercise.source_data].filter(Boolean).join('\n\n')}</p>;

  return (
    <div className={`grid gap-x-8 gap-y-3 text-sm text-[var(--text-secondary)] leading-relaxed ${wide ? 'lg:grid-cols-2' : ''}`}>
      <div className="min-w-0 flex flex-col gap-2 text-[var(--text-primary)]">
        {problem.problem.split('\n\n').map((paragraph, i) => needsMonospace(paragraph)
          ? <pre key={i} className={block.replace('max-h-48 overflow-y-auto', '')}>{paragraph}</pre>
          : <p key={i} className="whitespace-pre-wrap">{paragraph}</p>)}
      </div>
      <div className="min-w-0 flex flex-col gap-2">
      {problem.input && <Section title="Input"><p className="whitespace-pre-wrap">{problem.input}</p></Section>}
      {problem.output && <Section title="Output"><p className="whitespace-pre-wrap">{problem.output}</p></Section>}
      {problem.note && <Section title="Lưu ý"><p className="whitespace-pre-wrap">{problem.note}</p></Section>}
      {solution && (
        <div className="grid gap-3 sm:grid-cols-2">
          {solution.stdin && <div className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-semibold text-[var(--text-primary)]">Input ví dụ</h4>
              {onUseInput && <button onClick={() => onUseInput(solution.stdin)} className="text-xs text-[var(--accent)] hover:underline">Đưa vào ô Input</button>}
            </div>
            <pre className={block}>{solution.stdin}</pre>
          </div>}
          <div className="min-w-0">
            {problem.hideAnswer
              ? <details><summary className="cursor-pointer font-semibold text-[var(--text-primary)]">Đáp án (bấm để xem)</summary><pre className={block}>{solution.output}</pre></details>
              : <><h4 className="font-semibold text-[var(--text-primary)]">{solution.stdin ? 'Output ví dụ' : 'Output mong đợi'}</h4><pre className={block}>{solution.output}</pre></>}
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
