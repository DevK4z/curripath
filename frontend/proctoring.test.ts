import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ExamClock, InsertGuard, TabLock, changedSegments, devtoolsLikelyOpen, hasExtendedScreen, hasValidSeal, sessionCode, withSeal } from './src/engine/proctoring.ts';
import { EXAM_HISTORY_KEY, EXAM_SESSION_KEY, createSession, historyEntry, loadHistory, loadSession, recordHistory, saveSession } from './src/engine/examGrading.ts';
import { generateExamSpec, resolveExam } from './src/data/exams.ts';
import type { ChannelLike } from './src/engine/proctoring.ts';

const starter = '#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    // Viết lời giải ở đây\n\n    return 0;\n}';
const pasted = '    long long n; cin >> n; vector<long long> a(n); for (auto& x : a) cin >> x; sort(a.begin(), a.end());\n';

test('changedSegments finds what was removed and inserted', () => {
  assert.deepEqual(changedSegments('abcdef', 'abXYef'), { removed: 'cd', inserted: 'XY' });
  assert.deepEqual(changedSegments('aaa', 'aaaa'), { removed: '', inserted: 'a' });
  assert.deepEqual(changedSegments('same', 'same'), { removed: '', inserted: '' });
});

test('typing character by character is never flagged', () => {
  const guard = new InsertGuard(starter);
  const at = starter.indexOf('    // Viết');
  for (let i = 1; i <= pasted.length; i++) {
    assert.equal(guard.check(starter.slice(0, at) + pasted.slice(0, i) + starter.slice(at)), 0);
  }
});

test('a large block that never existed in the editor is flagged and can be undone', () => {
  const guard = new InsertGuard(starter);
  const withPaste = starter.replace('    // Viết lời giải ở đây\n', pasted);
  assert.ok(guard.check(withPaste) > 60);
  assert.equal(guard.accepted, starter, 'the accepted state is still the code before the paste');
});

test('undo/redo, duplicating own code and reformatting are not flagged', () => {
  const written = starter.replace('    // Viết lời giải ở đây\n', pasted);
  const guard = new InsertGuard(written); // e.g. code restored after reload
  // Delete the block, then undo (re-insert it).
  assert.equal(guard.check(starter), 0);
  assert.equal(guard.check(written), 0);
  // Duplicate the line (Shift+Alt+Down).
  assert.equal(guard.check(written.replace(pasted, pasted + pasted)), 0);
  // Reformat: only whitespace changes.
  assert.equal(guard.check(written.replace(pasted, pasted.replace(/; /g, ';\n    '))), 0);
});

test('small autocompletions stay below the threshold', () => {
  const guard = new InsertGuard(starter);
  assert.equal(guard.check(starter.replace('return 0;', 'for (int i = 0; i < n; i++) {}\n    return 0;')), 0);
});

test('devtools heuristic compensates for zoom', () => {
  const base = { outerWidth: 1440, innerWidth: 1440, outerHeight: 900, innerHeight: 900, devicePixelRatio: 2 };
  assert.equal(devtoolsLikelyOpen(base, 2), false);
  assert.equal(devtoolsLikelyOpen({ ...base, innerWidth: 1000 }, 2), true, 'docked to the side');
  assert.equal(devtoolsLikelyOpen({ ...base, innerHeight: 500 }, 2), true, 'docked to the bottom');
  // Zoom 150%: CSS viewport shrinks and devicePixelRatio grows by the same factor.
  assert.equal(devtoolsLikelyOpen({ ...base, innerWidth: 960, innerHeight: 600, devicePixelRatio: 3 }, 2), false);
});

test('extended screens are detected only when the browser reports them', () => {
  assert.equal(hasExtendedScreen({ isExtended: true }), true);
  assert.equal(hasExtendedScreen({ isExtended: false }), false);
  assert.equal(hasExtendedScreen({}), false);
  assert.equal(hasExtendedScreen(null), false);
});

// In-memory BroadcastChannel: every channel created from the same bus receives others' messages.
function bus() {
  const channels = new Set<ChannelLike>();
  return () => {
    const ch: ChannelLike = {
      onmessage: null,
      postMessage(message) { for (const other of channels) if (other !== ch) queueMicrotask(() => other.onmessage?.({ data: message })); },
      close() { channels.delete(ch); },
    };
    channels.add(ch);
    return ch;
  };
}

test('only the first tab owns the exam; a second tab is locked and the owner is told', async () => {
  const make = bus();
  const events: string[] = [];
  const first = new TabLock(make);
  await new Promise<void>(resolve => first.acquire({ waitMs: 20, onOwned: () => { events.push('first owned'); resolve(); }, onLocked: () => events.push('first locked'), onIntruder: () => events.push('intruder') }));
  const second = new TabLock(make);
  await new Promise<void>(resolve => second.acquire({ waitMs: 50, onOwned: () => { events.push('second owned'); resolve(); }, onLocked: () => { events.push('second locked'); resolve(); }, onIntruder: () => {} }));
  assert.deepEqual(events, ['first owned', 'intruder', 'second locked']);
  // After the owner closes, a new tab can take over.
  first.release(); second.release();
  const third = new TabLock(make);
  const result = await new Promise<string>(resolve => third.acquire({ waitMs: 20, onOwned: () => resolve('owned'), onLocked: () => resolve('locked'), onIntruder: () => {} }));
  assert.equal(result, 'owned');
  third.release();
});

test('without BroadcastChannel the tab simply owns the exam', () => {
  let owned = false;
  new TabLock(() => null).acquire({ onOwned: () => { owned = true; }, onLocked: () => {}, onIntruder: () => {} });
  assert.equal(owned, true);
});

function memoryStore() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => { data.set(k, v); },
    removeItem: (k: string) => { data.delete(k); },
  };
}
const edit = (store: ReturnType<typeof memoryStore>, key: string, fn: (v: any) => void) => {
  const v = JSON.parse(store.getItem(key)!);
  fn(v);
  store.setItem(key, JSON.stringify(v));
};

test('a seal survives a JSON round trip and breaks on any edit', () => {
  const sealed = JSON.parse(JSON.stringify(withSeal({ a: 1, b: 'x', c: [1, 2], d: undefined })));
  assert.equal(hasValidSeal(sealed), true);
  assert.equal(hasValidSeal({ ...sealed, a: 2 }), false);
  assert.equal(hasValidSeal({ a: 1, b: 'x', c: [1, 2] }), false, 'a missing seal is not valid');
  assert.equal(hasValidSeal(withSeal({ ...sealed, a: 3 })), true, 'withSeal replaces an old seal');
});

test('a saved session loads clean; edits made outside the app mark it tampered', () => {
  const spec = generateExamSpec({ chapters: ['L5'], problemCount: 1, proctored: true, maxViolations: 3, seed: 1 });
  const store = memoryStore();
  const session = createSession(spec, 1_000_000);
  session.violations.push({ at: 1_000_500, reason: 'x' });
  saveSession(session, store);
  assert.equal(loadSession(store)?.tampered, undefined);

  edit(store, EXAM_SESSION_KEY, v => { v.violations = []; });
  const wiped = loadSession(store)!;
  assert.equal(wiped.tampered, true);
  // Re-saving keeps the mark: the seal cannot be used to launder the edit.
  saveSession(wiped, store);
  assert.equal(loadSession(store)?.tampered, true);
});

test('an extended deadline is cut back to the exam duration', () => {
  const spec = generateExamSpec({ chapters: ['L5'], problemCount: 1, proctored: false, maxViolations: 3, seed: 1 });
  const store = memoryStore();
  saveSession(createSession(spec, 0), store);
  edit(store, EXAM_SESSION_KEY, v => { v.endsAt += 3_600_000; });
  const s = loadSession(store)!;
  assert.equal(s.endsAt, spec.durationMinutes * 60_000);
  assert.equal(s.tampered, true);
});

test('history entries are sealed; edited or legacy entries are unverified', () => {
  const spec = generateExamSpec({ chapters: ['L5'], problemCount: 1, proctored: true, maxViolations: 3, seed: 1 });
  const exam = resolveExam(spec)!;
  const store = memoryStore();
  const session = { ...createSession(spec, 0), submittedAt: 60_000 };
  recordHistory(historyEntry(exam, session, 10), store);
  assert.equal(loadHistory(store)[0].unverified, undefined);
  assert.equal('seal' in loadHistory(store)[0], false, 'the seal stays in storage');

  edit(store, EXAM_HISTORY_KEY, list => { list[0].score = 10; });
  assert.equal(loadHistory(store)[0].unverified, true);
  // Recording another attempt re-seals the old one but keeps it unverified.
  recordHistory(historyEntry(exam, { ...session, startedAt: 1, submittedAt: 120_000 }, 10), store);
  const list = loadHistory(store);
  assert.deepEqual(list.map(e => !!e.unverified), [false, true]);

  const tampered = { ...session, startedAt: 2, submittedAt: 180_000, tampered: true };
  assert.equal(historyEntry(exam, tampered, 10).unverified, true);
});

test('ExamClock compensates when the system clock is set back, not when it jumps forward', () => {
  let wall = 1_000_000, mono = 0;
  const clock = new ExamClock(0, () => wall, () => mono);
  wall += 500; mono += 500;
  assert.equal(clock.tick(), 0);
  assert.equal(clock.now, 1_000_500);

  // Clock set back 10 minutes: the effective time keeps going.
  mono += 500; wall += 500 - 600_000;
  assert.equal(clock.tick(), 600_000);
  assert.equal(clock.now, 1_001_000);

  // Small NTP corrections and sleep (forward jump) are ignored.
  mono += 500; wall += 500 - 1000;
  assert.equal(clock.tick(), 0);
  wall += 3_600_000;
  assert.equal(clock.tick(), 0);
});

test('ExamClock.catchUp detects a clock set back while the page was closed', () => {
  const clock = new ExamClock(0, () => 5_000_000, () => 0);
  assert.equal(clock.catchUp(undefined), 0);
  assert.equal(clock.catchUp(5_002_000), 0, 'within tolerance');
  assert.equal(clock.catchUp(5_600_000), 600_000);
  assert.equal(clock.now, 5_600_000);
});

test('session codes are short, stable and differ between attempts', () => {
  assert.match(sessionCode('exam', 1), /^[0-9A-Z]{6}$/);
  assert.equal(sessionCode('exam', 1), sessionCode('exam', 1));
  assert.notEqual(sessionCode('exam', 1), sessionCode('exam', 2));
});
