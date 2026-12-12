import { JSDOM } from 'jsdom';
import { after, test, mock } from 'node:test';
import assert from 'node:assert/strict';

// Inside Safe Exam Browser: SEB's JavaScript API is present and there is no Fullscreen API at all.
const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://devk4z.github.io/codelens/' });
(dom.window as any).SafeExamBrowser = { version: 'SEB_macOS_3.7.3' };
let fullscreenRequests = 0;
(dom.window.HTMLElement.prototype as any).requestFullscreen = async () => { fullscreenRequests++; throw new Error('not allowed'); };
for (const key of ['window', 'document', 'HTMLElement', 'localStorage', 'MutationObserver'])
  Object.defineProperty(globalThis, key, { value: (dom.window as any)[key], configurable: true });
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
globalThis.fetch = async () => new Response(JSON.stringify({ status: 'ok', runner: 'sandbox' }), { headers: { 'Content-Type': 'application/json' } });

const React = await import('react');
const { render, screen, fireEvent, cleanup, waitFor } = await import('@testing-library/react');
mock.module('./src/components/CodeEditor.tsx', {
  namedExports: { CodeEditor: (props: any) => React.createElement('textarea', { 'aria-label': 'Test code editor', value: props.code, onChange: (e: any) => props.onChange(e.target.value) }) },
});
const { ExamMode } = await import('./src/components/ExamMode.tsx');
const { generateExamSpec } = await import('./src/data/exams.ts');
const { createSession, saveSession, loadSession } = await import('./src/engine/examGrading.ts');

const editor = () => screen.getByLabelText('Test code editor') as HTMLTextAreaElement;

test('the lobby says it is running in SEB and starts a proctored exam without fullscreen', async () => {
  cleanup();
  localStorage.clear();
  render(React.createElement(ExamMode, { theme: 'dark', onExit: () => {} }));
  await waitFor(() => assert.ok(screen.getByText(/Đang chạy trong Safe Exam Browser/)));
  assert.equal(screen.queryByText(/Bắt đầu \(toàn màn hình\)/), null);
  fireEvent.click(screen.getAllByRole('button', { name: /^Bắt đầu$/ })[0]);
  await waitFor(() => editor(), { timeout: 3000 });
  assert.equal(fullscreenRequests, 0, 'never asks for fullscreen');
  assert.equal(screen.queryByRole('alertdialog', { name: 'Yêu cầu toàn màn hình' }), null);
  assert.equal(loadSession()?.violations.length, 0);
});

test('resuming a proctored session in SEB does not demand fullscreen', async () => {
  cleanup();
  localStorage.clear();
  saveSession(createSession(generateExamSpec({ chapters: ['L5'], problemCount: 1, proctored: true, maxViolations: 5, seed: 1 })));
  render(React.createElement(ExamMode, { theme: 'dark', onExit: () => {} }));
  await waitFor(() => editor(), { timeout: 3000 });
  dom.window.document.dispatchEvent(new dom.window.Event('fullscreenchange'));
  await new Promise(r => setTimeout(r, 50));
  assert.equal(screen.queryByRole('alertdialog', { name: 'Yêu cầu toàn màn hình' }), null);
  assert.equal(loadSession()?.violations.length, 0);
});

// Both tests leave an exam running; stop its timers so the process can exit.
after(() => { cleanup(); dom.window.close(); });
