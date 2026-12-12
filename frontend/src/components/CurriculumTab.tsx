import { useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  apiClient,
  formatApiError,
  type CurriculumDetail,
  type CurriculumSummary,
  type HasseResponse,
  type UserInfo,
} from '../api/client';
import { HasseView } from './HasseView';

interface CurriculumTabProps {
  curricula: CurriculumSummary[];
  activeCurriculum: CurriculumDetail | null;
  hasse: HasseResponse | null;
  passed: string[];
  theme: 'dark' | 'light';
  user: UserInfo | null;
  onSelectCurriculum: (id: string) => void;
  onCustomValidated: (cur: CurriculumDetail, hasse: HasseResponse | null, cycle: string[] | null) => void;
  onCatalogChanged: (selectId?: string) => void;
  onTogglePassed: (code: string) => void;
  onSetPassed: (codes: string[]) => void;
  cycle: string[] | null;
}

export function CurriculumTab({
  curricula,
  activeCurriculum,
  hasse,
  passed,
  theme,
  user,
  onSelectCurriculum,
  onCustomValidated,
  onCatalogChanged,
  onTogglePassed,
  onSetPassed,
  cycle,
}: CurriculumTabProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const staffFileRef = useRef<HTMLInputElement | null>(null);
  const [search, setSearch] = useState('');
  const [uploadName, setUploadName] = useState('');
  const [uploadInstitution, setUploadInstitution] = useState('');
  const [uploadMsg, setUploadMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [uploading, setUploading] = useState(false);

  const passedSet = new Set(passed);

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>, saveToCatalog: boolean) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadMsg(null);
    const name = uploadName.trim() || file.name.replace(/\.(csv|xlsx)$/i, '');
    const inst = uploadInstitution.trim() || 'Tải lên cá nhân';
    try {
      if (saveToCatalog) {
        const created = await apiClient.createCurriculum(file, name, inst);
        setUploadMsg({ kind: 'ok', text: `Đã lưu CTĐT "${created.name}" vào danh mục chung.` });
        onCatalogChanged(created.id);
      } else {
        const res = await apiClient.validateUpload(file, name, inst);
        if (res.curriculum) {
          onCustomValidated(res.curriculum, res.hasse, res.cycle);
        }
        setUploadMsg({
          kind: res.valid ? 'ok' : 'err',
          text: res.message,
        });
      }
    } catch (err) {
      setUploadMsg({ kind: 'err', text: formatApiError(err) });
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  async function handleDeleteCurriculum(id: string) {
    try {
      await apiClient.deleteCurriculum(id);
      setUploadMsg({ kind: 'ok', text: 'Đã xóa CTĐT tùy chỉnh khỏi danh mục.' });
      onCatalogChanged('vju_cse');
    } catch (err) {
      setUploadMsg({ kind: 'err', text: formatApiError(err) });
    }
  }

  const filteredCourses = (activeCurriculum?.courses ?? []).filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q);
  });

  const activeSummary = curricula.find((c) => c.id === activeCurriculum?.id);

  return (
    <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[380px_1fr] gap-3 p-3 overflow-y-auto lg:overflow-hidden">
      {/* Left panel: Catalog, F1 Upload & Transcript checklist */}
      <aside className="workspace-pane flex flex-col min-h-0">
        <div className="editor-toolbar justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <Database size={14} className="text-[var(--accent)]" />
            <span>Chương trình đào tạo & Bảng điểm</span>
          </div>
          {activeSummary && !activeSummary.is_builtin && user?.role === 'staff' && (
            <button
              type="button"
              onClick={() => void handleDeleteCurriculum(activeSummary.id)}
              className="icon-button text-red-400"
              title="Xóa CTĐT tùy chỉnh này"
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>

        <div className="p-3 border-b border-[var(--border)] flex flex-col gap-2.5">
          <label className="flex flex-col gap-1 text-xs">
            <span className="text-[var(--text-secondary)] font-medium">
              Chọn CTĐT thực tế ({curricula.length} chương trình)
            </span>
            <select
              value={activeCurriculum?.id === 'custom' ? '' : (activeCurriculum?.id ?? '')}
              onChange={(e) => e.target.value && onSelectCurriculum(e.target.value)}
              className="h-9 rounded-lg border border-[var(--border)] bg-[var(--bg-primary)] px-2.5 text-xs font-medium"
            >
              {activeCurriculum?.id === 'custom' && (
                <option value="">[Tạm thời] {activeCurriculum.name}</option>
              )}
              {curricula.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} — {item.institution} ({item.course_count} môn, {item.total_credits} TC)
                </option>
              ))}
            </select>
          </label>

          {/* F1 CSV/XLSX Upload */}
          <div className="rounded-lg border border-dashed border-[var(--border)] bg-[var(--bg-secondary)]/60 p-2.5 flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5">
                <Upload size={13} className="text-[var(--accent)]" />
                Tải lên CTĐT (.csv / .xlsx)
              </span>
              <span className="text-[10px] text-[var(--text-secondary)]">F1 · Kiểm tra DAG</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="text"
                value={uploadName}
                onChange={(e) => setUploadName(e.target.value)}
                placeholder="Tên CTĐT (tùy chọn)"
                className="h-7 rounded-md border border-[var(--border)] bg-[var(--bg-panel)] px-2 text-xs"
              />
              <input
                type="text"
                value={uploadInstitution}
                onChange={(e) => setUploadInstitution(e.target.value)}
                placeholder="Tên trường"
                className="h-7 rounded-md border border-[var(--border)] bg-[var(--bg-panel)] px-2 text-xs"
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept=".csv,.xlsx"
                className="hidden"
                onChange={(e) => void handleFileUpload(e, false)}
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
                className="viz-tool flex-1 justify-center"
              >
                {uploading ? 'Đang kiểm tra...' : 'Kiểm tra & xem thử'}
              </button>
              {user?.role === 'staff' && (
                <>
                  <input
                    ref={staffFileRef}
                    type="file"
                    accept=".csv,.xlsx"
                    className="hidden"
                    disabled={uploading}
                    onChange={(e) => void handleFileUpload(e, true)}
                  />
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => staffFileRef.current?.click()}
                    className="run-button h-7 px-2.5 text-xs"
                  >
                    Lưu danh mục
                  </button>
                </>
              )}
            </div>
            {uploadMsg && (
              <div
                className={`text-[11px] rounded-md px-2.5 py-1.5 flex items-start gap-1.5 ${
                  uploadMsg.kind === 'ok'
                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                    : 'bg-red-500/10 text-red-400 border border-red-500/30'
                }`}
              >
                {uploadMsg.kind === 'ok' ? (
                  <CheckCircle2 size={13} className="shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle size={13} className="shrink-0 mt-0.5" />
                )}
                <span>{uploadMsg.text}</span>
              </div>
            )}
          </div>

          {cycle && (
            <div className="rounded-lg border border-red-500/50 bg-red-500/10 p-2.5 text-xs text-red-300">
              <strong className="block mb-1">Phát hiện chu trình tiên quyết!</strong>
              <code className="text-[11px] break-all">{cycle.join(' → ')}</code>
            </div>
          )}
        </div>

        {/* Transcript checklist */}
        <div className="px-3 py-2 border-b border-[var(--border)] flex items-center gap-2">
          <div className="relative flex-1">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-secondary)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm mã hoặc tên học phần..."
              className="w-full h-8 pl-8 pr-2.5 rounded-lg border border-[var(--border)] bg-[var(--bg-primary)] text-xs"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              const sem1 = (activeCurriculum?.courses ?? [])
                .filter((c) => c.recommended_term === 1)
                .map((c) => c.code);
              onSetPassed(sem1);
            }}
            className="viz-tool text-[11px]"
            title="Đánh dấu đã hoàn thành các môn Kỳ 1"
          >
            + Kỳ 1
          </button>
          <button
            type="button"
            onClick={() => onSetPassed([])}
            className="viz-tool text-[11px]"
            title="Xóa toàn bộ bảng điểm"
          >
            Xóa ({passed.length})
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-2 flex flex-col gap-1">
          {filteredCourses.map((c) => {
            const isPassed = passedSet.has(c.code);
            const st = hasse?.status[c.code] ?? 'locked';
            return (
              <label
                key={c.code}
                className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                  isPassed
                    ? 'border-emerald-500/40 bg-emerald-500/10'
                    : 'border-transparent hover:bg-[var(--bg-secondary)]'
                }`}
              >
                <input
                  type="checkbox"
                  checked={isPassed}
                  onChange={() => onTogglePassed(c.code)}
                  className="accent-emerald-500"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono font-semibold text-[11px]">{c.code}</span>
                    {c.elective_group && (
                      <span className="text-[10px] px-1.5 rounded bg-[var(--bg-secondary)] text-[var(--accent)]">
                        {c.elective_group}
                      </span>
                    )}
                    <span className="ml-auto text-[11px] text-[var(--text-secondary)]">
                      {c.credits} TC
                    </span>
                  </div>
                  <p className="truncate text-[11px] text-[var(--text-secondary)]">{c.name}</p>
                </div>
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    st === 'completed'
                      ? 'bg-emerald-500'
                      : st === 'eligible'
                        ? 'bg-blue-500'
                        : 'bg-slate-500/60'
                  }`}
                  title={st === 'completed' ? 'Đã học' : st === 'eligible' ? 'Đủ điều kiện' : 'Chưa đủ ĐK'}
                />
              </label>
            );
          })}
        </div>
      </aside>

      {/* Right panel: Layered Hasse Diagram (F2) */}
      <section className="workspace-pane min-h-0">
        {activeCurriculum ? (
          <HasseView
            courses={activeCurriculum.courses}
            hasse={hasse}
            cycle={cycle}
            theme={theme}
            onTogglePassed={onTogglePassed}
          />
        ) : (
          <div className="empty-workspace">
            <h3>Đang tải chương trình đào tạo...</h3>
          </div>
        )}
      </section>
    </div>
  );
}
