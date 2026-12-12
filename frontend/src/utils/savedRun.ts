export const SAVED_RUN_KEY = 'codelens.saved-run.v1';
export const OPEN_EXERCISE_KEY = 'codelens.open-exercise.v1';

/** Each exercise has its own slot; code written without an exercise uses SAVED_RUN_KEY. */
export const savedRunKey = (exerciseId?: string | null) =>
  exerciseId ? `codelens.exercise-run.v1.${exerciseId}` : SAVED_RUN_KEY;

export interface SavedRun {
  version: 1;
  code: string;
  stdin: string;
  mode: 'run' | 'visualize';
  standard: 'gnu++17' | 'gnu++20';
  savedAt: number;
}

export type RunDraft = Omit<SavedRun, 'version' | 'savedAt'>;
type DraftStorage = Pick<Storage, 'getItem' | 'setItem'>;

function browserStorage(): DraftStorage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function readSavedRun(storage: DraftStorage | null = browserStorage(), exerciseId?: string | null): SavedRun | null {
  try {
    const raw = storage?.getItem(savedRunKey(exerciseId));
    if (!raw) return null;
    const saved: unknown = JSON.parse(raw);
    if (!saved || typeof saved !== 'object') return null;
    const record = saved as Partial<SavedRun>;
    if (record.version !== 1 || typeof record.code !== 'string' || typeof record.stdin !== 'string' ||
        !['run', 'visualize'].includes(record.mode || '') ||
        !['gnu++17', 'gnu++20'].includes(record.standard || '') ||
        typeof record.savedAt !== 'number' || !Number.isFinite(record.savedAt) || record.savedAt <= 0) return null;
    return record as SavedRun;
  } catch {
    // Invalid or inaccessible storage must not stop the editor from opening.
    return null;
  }
}

export function saveRun(draft: RunDraft, storage: DraftStorage | null = browserStorage(), exerciseId?: string | null): SavedRun | null {
  if (!storage) return null;
  const { code, stdin, mode, standard } = draft;
  const saved: SavedRun = { code, stdin, mode, standard, version: 1, savedAt: Date.now() };
  try {
    storage.setItem(savedRunKey(exerciseId), JSON.stringify(saved));
    return saved;
  } catch {
    // Quota/privacy failures should never prevent running the code.
    return null;
  }
}

/** The exercise being worked on, so a reload puts its code back under the right exercise. */
export function readOpenExercise(storage: DraftStorage | null = browserStorage()): string | null {
  try { return storage?.getItem(OPEN_EXERCISE_KEY) || null; } catch { return null; }
}

export function saveOpenExercise(exerciseId: string | null, storage: DraftStorage | null = browserStorage()) {
  try { storage?.setItem(OPEN_EXERCISE_KEY, exerciseId ?? ''); } catch { /* Optional: only affects what a reload opens. */ }
}
