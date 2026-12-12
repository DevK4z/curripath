import { Fragment, useMemo, useState } from 'react';
import {
  ArrowLeft, BookOpen, ClipboardList, Clock, Dices, Eye, History, Maximize, Play, RotateCcw, ShieldAlert, Sparkles, Trash2,
} from 'lucide-react';
import { DifficultyBadge } from '../DifficultyBadge';
import { ExamReview } from '../ExamReview';
import {
  DIFFICULTIES, EXAM_CHAPTERS, EXTRA_CHAPTER_IDS, LECTURE_CHAPTER_IDS, PRESET_EXAMS, PRESET_SPECS, availableProblems, availableQuestions,
  chapterTitle, generateExamSpec, isDifficulty, resolveExam, suggestDuration,
} from '../../data/exams';
import type { Difficulty, ExamSpec } from '../../data/exams';
import { formatClock, formatPoints, scoreProblem } from '../../engine/examGrading';
import type { ExamHistoryEntry } from '../../engine/examGrading';
import { IN_SEB } from '../../engine/fullscreen';
import { ChapterBars, ProctorRules, SebNotice, TheoryReview } from './ExamParts';

interface BuilderPrefs {
  chapters: string[];
  difficulties: Difficulty[];
  problemCount: number;
  questionCount: number;
  proctored: boolean;
  durationMinutes: number | null; // null: dùng thời gian gợi ý
  maxViolations: number;
}

const PREFS_KEY = 'codelens.exam-builder.v2';
const VIOLATION_CHOICES = [1, 2, 3, 5];
const ALL_DIFFICULTIES = DIFFICULTIES.map(d => d.id);
const DEFAULT_PREFS: BuilderPrefs = {
  chapters: EXAM_CHAPTERS.map(c => c.id), difficulties: ALL_DIFFICULTIES, problemCount: 3, questionCount: 10, proctored: true, durationMinutes: null, maxViolations: 3,
};

function loadPrefs(): BuilderPrefs {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const p = JSON.parse(raw) as Partial<BuilderPrefs>;
    return {
      chapters: Array.isArray(p.chapters) ? p.chapters.filter(id => EXAM_CHAPTERS.some(c => c.id === id)) : DEFAULT_PREFS.chapters,
      difficulties: Array.isArray(p.difficulties) ? p.difficulties.filter(isDifficulty) : DEFAULT_PREFS.difficulties,
      problemCount: typeof p.problemCount === 'number' ? p.problemCount : DEFAULT_PREFS.problemCount,
      questionCount: typeof p.questionCount === 'number' ? p.questionCount : DEFAULT_PREFS.questionCount,
      proctored: typeof p.proctored === 'boolean' ? p.proctored : DEFAULT_PREFS.proctored,
      durationMinutes: typeof p.durationMinutes === 'number' ? p.durationMinutes : null,
      maxViolations: typeof p.maxViolations === 'number' && VIOLATION_CHOICES.includes(p.maxViolations) ? p.maxViolations : DEFAULT_PREFS.maxViolations,
    };
  } catch { return DEFAULT_PREFS; }
}

function savePrefs(p: BuilderPrefs) {
  try { window.localStorage.setItem(PREFS_KEY, JSON.stringify(p)); } catch { /* optional */ }
}

const CHAPTER_GROUPS: { label: string; ids: string[] }[] = [
  { label: 'Tất cả', ids: EXAM_CHAPTERS.map(c => c.id) },
  { label: 'Bài giảng (L1–L9)', ids: LECTURE_CHAPTER_IDS },
  { label: 'Giữa kỳ (L1–L5)', ids: ['L1', 'L2', 'L3.1', 'L3.2', 'L4', 'L5'] },
  { label: 'Cuối kỳ (L6–L9)', ids: ['L6', 'L7', 'L8', 'L9'] },
  { label: 'Mở rộng', ids: EXTRA_CHAPTER_IDS },
  { label: 'Bỏ chọn', ids: [] },
];

const CHAPTER_SECTIONS = [
  { label: 'Theo bài giảng', chapters: EXAM_CHAPTERS.filter(c => !c.extra) },
  { label: 'Mở rộng (ngoài bài giảng)', chapters: EXAM_CHAPTERS.filter(c => c.extra) },
];

const clampInt = (v: string, min: number, max: number) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
};

export function ExamLobby({ initialDraft, onStart, onExit, startError, history, onClearHistory }: {
  initialDraft: ExamSpec | null; onStart: (spec: ExamSpec) => void; onExit: () => void; startError: string | null;
  history: ExamHistoryEntry[]; onClearHistory: () => void;
}) {
  const [prefs, setPrefs] = useState<BuilderPrefs>(() => loadPrefs());
  const [reviewId, setReviewId] = useState<string | null>(null);
  const [draft, setDraft] = useState<ExamSpec | null>(initialDraft);
  const draftExam = useMemo(() => (draft ? resolveExam(draft) : null), [draft]);

  const change = (patch: Partial<BuilderPrefs>) => {
    setPrefs(prev => { const next = { ...prev, ...patch }; savePrefs(next); return next; });
    setDraft(null);
  };

  const levels = prefs.difficulties;
  const avail = levels.length ? availableProblems(prefs.chapters, levels) : 0;
  const count = Math.min(prefs.problemCount, avail);
  const availQ = levels.length ? availableQuestions(prefs.chapters, levels) : 0;
  const qCount = Math.min(prefs.questionCount, availQ);
  const suggested = suggestDuration(count, qCount);
  const duration = prefs.durationMinutes ?? suggested;
  const canGenerate = prefs.chapters.length > 0 && levels.length > 0 && count + qCount > 0;
  const theoryChapters = EXAM_CHAPTERS.filter(c => availableQuestions([c.id]) > 0).map(c => c.id);

  const generate = () => {
    if (!canGenerate) return;
    setDraft(generateExamSpec({
      chapters: prefs.chapters, difficulties: levels, problemCount: count, questionCount: qCount, durationMinutes: duration,
      proctored: prefs.proctored, maxViolations: prefs.maxViolations,
    }));
  };

  const toggleChapter = (id: string) => change({
    chapters: prefs.chapters.includes(id) ? prefs.chapters.filter(c => c !== id) : [...prefs.chapters, id],
  });

  const toggleDifficulty = (d: Difficulty) => change({
    difficulties: ALL_DIFFICULTIES.filter(x => (x === d ? !levels.includes(d) : levels.includes(x))),
  });

  // Thống kê theo chương gộp từ lịch sử.
  const chapterStats = useMemo(() => {
    const map = new Map<string, { got: number; max: number }>();
    for (const h of history) for (const c of h.byChapter) {
      const row = map.get(c.chapter) ?? { got: 0, max: 0 };
      row.got += c.got; row.max += c.max;
      map.set(c.chapter, row);
    }
    return EXAM_CHAPTERS.flatMap(c => {
      const row = map.get(c.id);
      return row && row.max > 0 ? [{ chapter: c.id, got: row.got, max: row.max }] : [];
    });
  }, [history]);

  const card = 'rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] p-5 flex flex-col gap-4';
  const input = 'w-24 px-2 py-1.5 rounded border border-[var(--border)] bg-[var(--bg-primary)]';

  return (
    <div className="max-w-5xl w-full mx-auto p-4 md:p-8 flex flex-col gap-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-2xl font-bold flex items-center gap-2"><ClipboardList className="text-[var(--accent)]" /> Làm bài thi</h2>
        <button onClick={onExit} className="flex items-center gap-1 px-3 py-2 rounded border border-[var(--border)] hover:bg-[var(--bg-secondary)] text-sm">
          <ArrowLeft size={16} /> Quay về CodeLens
        </button>
      </div>

      {IN_SEB && <SebNotice />}

      {startError && <p role="alert" className="p-3 rounded bg-red-500/15 text-red-500 text-sm">{startError}</p>}

      {/* ---- Tạo đề theo chương ---- */}
      <section className={card} aria-label="Tạo đề theo chương">
        <h3 className="text-lg font-semibold flex items-center gap-2"><Sparkles size={18} className="text-[var(--accent)]" /> Tạo đề theo chương</h3>

        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-medium mr-1">Chọn chương:</span>
            {CHAPTER_GROUPS.map(g => (
              <button key={g.label} onClick={() => change({ chapters: g.ids })}
                className="px-2.5 py-1 rounded-full border border-[var(--border)] hover:bg-[var(--bg-secondary)] text-xs">{g.label}</button>
            ))}
          </div>
          {CHAPTER_SECTIONS.map(section => (
            <div key={section.label} className="flex flex-col gap-1.5">
              <p className="text-xs font-medium uppercase tracking-wide text-[var(--text-secondary)]">{section.label}</p>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {section.chapters.map(c => {
                  const on = prefs.chapters.includes(c.id);
                  const total = availableProblems([c.id]);
                  const matched = levels.length ? availableProblems([c.id], levels) : 0;
                  const theory = availableQuestions([c.id]);
                  return (
                    <label key={c.id} className={`flex items-start gap-2 p-2.5 rounded border cursor-pointer text-sm ${on ? 'border-[var(--accent)] bg-[var(--accent)]/10' : 'border-[var(--border)] hover:bg-[var(--bg-secondary)]'}`}>
                      <input type="checkbox" checked={on} onChange={() => toggleChapter(c.id)} className="mt-0.5 accent-[var(--accent)]" />
                      <span className="flex flex-col">
                        <span><strong>{c.id}</strong> · {c.title}</span>
                        <span className="text-xs text-[var(--text-secondary)]">
                          {matched === total ? `${total} bài` : `${matched}/${total} bài đúng độ khó đã chọn`}
                          {theory > 0 && ` · ${theory} câu lý thuyết`}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-sm" role="group" aria-label="Độ khó">
          <span className="font-medium mr-1">Độ khó:</span>
          {DIFFICULTIES.map(d => {
            const on = levels.includes(d.id);
            return (
              <button key={d.id} onClick={() => toggleDifficulty(d.id)} aria-pressed={on}
                className={`px-3 py-1 rounded-full border text-xs ${on ? 'border-[var(--accent)] bg-[var(--accent)]/10 font-medium' : 'border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]'}`}>
                {d.label} <span className="text-[var(--text-secondary)]">({availableProblems(prefs.chapters, [d.id])})</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm">
          <label className="flex flex-col gap-1">
            <span>Số bài lập trình <span className="text-[var(--text-secondary)]">(tối đa {avail})</span></span>
            <input type="number" min={0} max={avail} value={count} className={input} aria-label="Số bài lập trình"
              onChange={e => change({ problemCount: clampInt(e.target.value, 0, avail) })} />
          </label>
          <label className="flex flex-col gap-1">
            <span>Số câu lý thuyết <span className="text-[var(--text-secondary)]">(tối đa {availQ})</span></span>
            <input type="number" min={0} max={availQ} value={qCount} className={input} aria-label="Số câu lý thuyết" disabled={availQ === 0}
              onChange={e => change({ questionCount: clampInt(e.target.value, 0, availQ) })} />
            {availQ === 0 && <span className="text-xs text-[var(--text-secondary)]">Hiện có câu lý thuyết cho {theoryChapters.join(', ')}.</span>}
          </label>
          <label className="flex flex-col gap-1">
            <span>Thời gian (phút)</span>
            <span className="flex items-center gap-2">
              <input type="number" min={1} max={300} value={duration} className={input}
                onChange={e => change({ durationMinutes: clampInt(e.target.value, 1, 300) })} />
              {prefs.durationMinutes !== null && prefs.durationMinutes !== suggested && (
                <button onClick={() => change({ durationMinutes: null })} className="text-xs underline text-[var(--accent)]">Dùng gợi ý ({suggested})</button>
              )}
            </span>
          </label>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 text-sm" role="radiogroup" aria-label="Chế độ">
          {[
            { v: true, title: 'Thi có giám sát', desc: 'Toàn màn hình, tính vi phạm, cấm dán code.', icon: <ShieldAlert size={16} /> },
            { v: false, title: 'Luyện tập', desc: 'Không giám sát, không tính vi phạm — vẫn có giờ và chấm test ẩn khi nộp.', icon: <BookOpen size={16} /> },
          ].map(m => (
            <label key={m.title} className={`flex-1 flex items-start gap-2 p-3 rounded border cursor-pointer ${prefs.proctored === m.v ? 'border-[var(--accent)] bg-[var(--accent)]/10' : 'border-[var(--border)]'}`}>
              <input type="radio" name="exam-mode" checked={prefs.proctored === m.v} onChange={() => change({ proctored: m.v })} className="mt-0.5 accent-[var(--accent)]" />
              <span className="flex flex-col"><span className="font-medium flex items-center gap-1">{m.icon} {m.title}</span>
                <span className="text-xs text-[var(--text-secondary)]">{m.desc}</span></span>
            </label>
          ))}
        </div>

        {prefs.proctored && (
          <label className="flex flex-wrap items-center gap-2 text-sm">
            <ShieldAlert size={16} className="text-yellow-500" /> Tự động nộp bài khi vi phạm
            <select value={prefs.maxViolations} onChange={e => change({ maxViolations: Number(e.target.value) })}
              className="px-2 py-1 rounded border border-[var(--border)] bg-[var(--bg-primary)]">
              {VIOLATION_CHOICES.map(n => <option key={n} value={n}>{n === 1 ? '1 lần (nghiêm ngặt nhất)' : `${n} lần`}</option>)}
            </select>
          </label>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button onClick={generate} disabled={!canGenerate}
            className="flex items-center gap-2 px-4 py-2 rounded bg-[var(--accent)] text-white font-medium hover:opacity-90 disabled:opacity-40">
            <Dices size={16} /> {draft ? 'Đổi đề khác' : 'Tạo đề'}
          </button>
          {!canGenerate && (
            <span className="text-xs text-[var(--text-secondary)]">
              {prefs.chapters.length === 0 ? 'Chọn ít nhất một chương.'
                : levels.length === 0 ? 'Chọn ít nhất một độ khó.'
                  : 'Chọn ít nhất 1 bài lập trình hoặc 1 câu lý thuyết (các chương và độ khó đã chọn có thể chưa có).'}
            </span>
          )}
        </div>

        {draft && draftExam && (
          <div className="rounded-lg border border-[var(--accent)]/50 bg-[var(--accent)]/5 p-4 flex flex-col gap-3 text-sm" aria-label="Đề vừa tạo">
            <div className="flex flex-wrap justify-between gap-2">
              <strong>{draftExam.title}</strong>
              <span className="text-[var(--text-secondary)] flex items-center gap-3">
                <span className="flex items-center gap-1"><Clock size={14} /> {draftExam.durationMinutes} phút</span>
                {draftExam.questions.length > 0 && <span>{draftExam.questions.length} câu lý thuyết · mỗi câu {formatPoints(draftExam.questions[0].points)} điểm</span>}
                {draftExam.problems.length > 0 && <span>{draftExam.problems.length} bài · mỗi bài {formatPoints(draftExam.problems[0].points)} điểm</span>}
              </span>
            </div>
            {draftExam.questions.length > 0 && (
              <p>Lý thuyết: {[...new Set(draftExam.questions.map(q => q.chapter))].map(ch =>
                `${draftExam.questions.filter(q => q.chapter === ch).length} câu ${ch} (${chapterTitle(ch)})`).join(', ')} — trắc nghiệm 4 lựa chọn.</p>
            )}
            <ol className="list-decimal pl-5 flex flex-col gap-0.5">
              {draftExam.problems.map(p => (
                <li key={p.id}>{p.title} <DifficultyBadge level={p.difficulty} /> <span className="text-xs text-[var(--text-secondary)]">— {p.chapter} {chapterTitle(p.chapter)}</span></li>
              ))}
            </ol>
            {count < prefs.problemCount && (
              <p className="text-xs text-orange-500">Các chương và độ khó đã chọn chỉ có {avail} bài nên đề được rút gọn.</p>
            )}
            {qCount < prefs.questionCount && availQ > 0 && (
              <p className="text-xs text-orange-500">Các chương và độ khó đã chọn chỉ có {availQ} câu lý thuyết.</p>
            )}
            {draftExam.proctored && <ProctorRules maxViolations={draftExam.maxViolations} />}
            <button onClick={() => onStart(draft)} className="self-start flex items-center gap-2 px-4 py-2 rounded bg-green-600 text-white font-medium hover:bg-green-700">
              {draftExam.proctored ? <><Maximize size={16} /> Bắt đầu{IN_SEB ? '' : ' (toàn màn hình)'}</> : <><Play size={16} /> Bắt đầu luyện tập</>}
            </button>
          </div>
        )}
      </section>

      {/* ---- Đề có sẵn ---- */}
      <section className="flex flex-col gap-3" aria-label="Đề có sẵn">
        <h3 className="text-lg font-semibold">Đề có sẵn</h3>
        <div className="grid md:grid-cols-2 gap-4">
          {PRESET_EXAMS.map(ex => (
            <article key={ex.id} className="rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] p-5 flex flex-col gap-3">
              <h4 className="font-semibold">{ex.title}</h4>
              <p className="text-sm text-[var(--text-secondary)] flex-1">{ex.description}</p>
              <div className="flex flex-wrap gap-3 text-xs text-[var(--text-secondary)]">
                <span className="flex items-center gap-1"><Clock size={14} /> {ex.durationMinutes} phút</span>
                <span>{ex.problems.length} bài</span>
                <span>Chương {ex.chapters.join(', ')}</span>
              </div>
              <button onClick={() => { const preset = PRESET_SPECS.find(s => s.id === ex.id); if (preset) onStart(preset); }}
                className="mt-1 flex items-center justify-center gap-2 px-4 py-2 rounded bg-[var(--accent)] text-white font-medium hover:opacity-90">
                <Maximize size={16} /> Bắt đầu{IN_SEB ? '' : ' (toàn màn hình)'}
              </button>
            </article>
          ))}
        </div>
        <ProctorRules maxViolations={3} />
      </section>

      {/* ---- Lịch sử ---- */}
      {history.length > 0 && (
        <section className={card} aria-label="Lịch sử làm bài">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-lg font-semibold flex items-center gap-2"><History size={18} /> Lịch sử làm bài</h3>
            <button onClick={() => { if (window.confirm('Xóa toàn bộ lịch sử làm bài?')) onClearHistory(); }}
              className="flex items-center gap-1 text-xs px-2 py-1 rounded border border-[var(--border)] hover:bg-[var(--bg-secondary)]">
              <Trash2 size={14} /> Xóa lịch sử
            </button>
          </div>
          {chapterStats.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <p className="text-sm font-medium">Tỉ lệ điểm theo chương (gộp mọi lần làm)</p>
              <ChapterBars rows={chapterStats} />
            </div>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-[var(--text-secondary)]">
                <tr><th className="py-1 pr-3">Thời điểm</th><th className="py-1 pr-3">Đề</th><th className="py-1 pr-3">Điểm</th><th className="py-1 pr-3">Thời gian</th><th /></tr>
              </thead>
              <tbody>
                {history.map(h => (
                  <Fragment key={h.id}>
                  <tr className="border-t border-[var(--border)]">
                    <td className="py-1.5 pr-3 whitespace-nowrap">{new Date(h.at).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })}</td>
                    <td className="py-1.5 pr-3">{h.title}{!h.proctored && <span className="ml-1 text-xs text-blue-500">(luyện tập)</span>}
                      {h.unverified && <span className="ml-1 text-xs text-red-500" title="Bản ghi không có chữ ký hợp lệ: làm trên bản cũ trước khi có niêm phong, hoặc dữ liệu đã bị sửa.">(chưa xác minh)</span>}</td>
                    <td className="py-1.5 pr-3 font-semibold whitespace-nowrap">{formatPoints(h.score)}/{formatPoints(h.max)}</td>
                    <td className="py-1.5 pr-3 whitespace-nowrap">{formatClock(h.durationMs)}</td>
                    <td className="py-1.5 text-right whitespace-nowrap">
                      <button onClick={() => setReviewId(reviewId === h.id ? null : h.id)} aria-expanded={reviewId === h.id}
                        className="inline-flex items-center gap-1 text-xs px-2 py-1 mr-1.5 rounded border border-[var(--accent)] text-[var(--accent)] hover:bg-[var(--accent)]/10">
                        <Eye size={12} /> {reviewId === h.id ? 'Đóng' : 'Xem lại'}
                      </button>
                      <button onClick={() => onStart(h.spec)} className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded border border-[var(--border)] hover:bg-[var(--bg-secondary)]">
                        <RotateCcw size={12} /> Làm lại
                      </button>
                    </td>
                  </tr>
                  {reviewId === h.id && (
                    <tr>
                      <td colSpan={5} className="py-3">
                        <HistoryReview entry={h} />
                      </td>
                    </tr>
                  )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

function HistoryReview({ entry }: { entry: ExamHistoryEntry }) {
  const exam = resolveExam(entry.spec);
  if (!exam) return <p className="text-sm text-[var(--text-secondary)]">Đề của lần làm này không còn trong ngân hàng.</p>;
  return (
    <div className="flex flex-col gap-3">
      {exam.questions.length > 0 && <TheoryReview questions={exam.questions} answers={entry.answers ?? {}} seed={historySeed(entry)} />}
      {exam.problems.length > 0 && (
        <ExamReview items={exam.problems.map(p => {
          const code = entry.codes?.[p.id];
          const verdicts = entry.verdicts?.[p.id];
          return { problem: p, code, verdicts, language: entry.langs?.[p.id], score: verdicts ? scoreProblem(p, verdicts) : undefined };
        })} />
      )}
    </div>
  );
}

/** Thời điểm bắt đầu của một lần làm trong lịch sử (id = `${spec.id}@${startedAt}`): seed xáo lựa chọn của lần làm đó. */
function historySeed(entry: ExamHistoryEntry): number | undefined {
  const seed = Number(entry.id.slice(entry.id.lastIndexOf('@') + 1));
  return Number.isFinite(seed) && seed > 0 ? seed : undefined;
}
