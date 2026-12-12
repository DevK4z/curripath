import { JSDOM } from 'jsdom';
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost:5173' });
for (const key of ['window', 'document', 'HTMLElement', 'localStorage', 'MutationObserver'])
  Object.defineProperty(globalThis, key, { value: (dom.window as any)[key], configurable: true });
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
Object.defineProperty(dom.window.document, 'fullscreenElement', { get: () => dom.window.document.body, configurable: true });
globalThis.fetch = async () => new Response(JSON.stringify({ status: 'ok', runner: 'sandbox' }), { headers: { 'Content-Type': 'application/json' } });

const React = await import('react');
const { render, screen, fireEvent, cleanup, waitFor, within } = await import('@testing-library/react');
mock.module('./src/components/CodeEditor.tsx', {
  namedExports: { CodeEditor: (props: any) => React.createElement('textarea', { 'aria-label': 'Test code editor', value: props.code, onChange: (e: any) => props.onChange(e.target.value) }) },
});
const { ExamMode } = await import('./src/components/ExamMode.tsx');
const { generateExamSpec, optionOrder, resolveExam } = await import('./src/data/exams.ts');
const { createSession, saveSession, loadSession } = await import('./src/engine/examGrading.ts');

test('a theory-only exam: answer on the theory page, submit, review answers with explanations', async () => {
  cleanup();
  localStorage.clear();
  const spec = generateExamSpec({ chapters: ['L8'], problemCount: 0, questionCount: 2, proctored: false, seed: 5 });
  const session = createSession(spec);
  saveSession(session);
  const [q1, q2] = resolveExam(spec)!.questions;

  render(React.createElement(ExamMode, { theme: 'dark', onExit: () => {} }));
  const group1 = await waitFor(() => screen.getByRole('radiogroup', { name: 'Câu 1' }), { timeout: 3000 });
  assert.equal(screen.queryByLabelText('Test code editor'), null, 'no code editor in a theory-only exam');
  const radios = within(group1).getAllByRole('radio');
  const order = optionOrder(session.startedAt, q1.id);
  // Pick the correct answer for question 1 (at its shuffled position) and a wrong one for question 2.
  fireEvent.click(radios[order.indexOf(q1.answer)]);
  const order2 = optionOrder(session.startedAt, q2.id);
  fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Câu 2' })).getAllByRole('radio')[order2.indexOf((q2.answer + 1) % 4)]);
  await waitFor(() => assert.deepEqual(loadSession()?.answers, { [q1.id]: q1.answer, [q2.id]: (q2.answer + 1) % 4 }));
  assert.ok(screen.getByText(/Lý thuyết \(2\/2 đã trả lời\)/));

  fireEvent.click(screen.getByRole('button', { name: /Nộp bài/ }));
  const dialog = screen.getByRole('alertdialog', { name: 'Xác nhận nộp bài' });
  assert.match(dialog.textContent ?? '', /Đã trả lời 2\/2 câu lý thuyết/);
  fireEvent.click(within(dialog).getByRole('button', { name: 'Nộp bài' }));

  const review = await waitFor(() => screen.getByRole('region', { name: 'Xem lại lý thuyết' }), { timeout: 3000 });
  assert.match(review.textContent ?? '', /đúng 1\/2 câu · 5\/10 điểm/);
  assert.match(within(screen.getByTestId(`theory-review-${q2.id}`)).getByText(/Giải thích/).parentElement?.textContent ?? '', new RegExp(q2.explanation.slice(0, 20).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.ok(screen.getByText('5'), 'total score shown');
  // The review lists the options in the order and with the letters shown during the exam.
  const items = within(screen.getByTestId(`theory-review-${q1.id}`)).getAllByRole('listitem');
  order.forEach((k, pos) => assert.ok(items[pos].textContent?.includes(`${'ABCD'[pos]}.${q1.options[k]}`), `review option ${'ABCD'[pos]}`));
  assert.match(items[order.indexOf(q1.answer)].textContent ?? '', /đáp án đúng/);
});

test('a mixed exam starts on the theory page and switches to code problems from the sidebar', async () => {
  cleanup();
  localStorage.clear();
  saveSession(createSession(generateExamSpec({ chapters: ['L8'], problemCount: 1, questionCount: 3, proctored: false, seed: 9 })));
  render(React.createElement(ExamMode, { theme: 'dark', onExit: () => {} }));
  await waitFor(() => screen.getByRole('radiogroup', { name: 'Câu 3' }), { timeout: 3000 });
  fireEvent.click(screen.getByRole('button', { name: /^Bài 1\./ }));
  await waitFor(() => screen.getByLabelText('Test code editor'));
  fireEvent.click(screen.getByRole('button', { name: /Lý thuyết \(0\/3/ }));
  await waitFor(() => screen.getByRole('radiogroup', { name: 'Câu 1' }));
});

test('the builder sets the number of theory questions and previews the split', async () => {
  cleanup();
  localStorage.clear();
  render(React.createElement(ExamMode, { theme: 'dark', onExit: () => {} }));
  const theory = await waitFor(() => screen.getByLabelText('Số câu lý thuyết')) as HTMLInputElement;
  fireEvent.change(theory, { target: { value: '6' } });
  fireEvent.change(screen.getByLabelText('Số bài lập trình'), { target: { value: '0' } });
  fireEvent.click(screen.getByRole('button', { name: /Tạo đề/ }));
  const draft = await waitFor(() => screen.getByLabelText('Đề vừa tạo'));
  assert.match(draft.textContent ?? '', /6 câu lý thuyết · mỗi câu 1,67 điểm/);
  assert.doesNotMatch(draft.textContent ?? '', /bài · mỗi bài/);
});
