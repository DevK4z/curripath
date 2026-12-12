import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SAMPLES } from './src/data/samples.ts';
import { GDB_SAMPLES } from './src/data/samplesGdb.ts';
import { DEMO_TRACES } from './src/data/demoTraces.ts';
import { GDB_TRACES } from './src/data/gdbTraces.ts';
import { withHeap, layoutHeap } from './src/engine/heap.ts';
import { compactTrace } from './src/engine/compact.ts';
import { buildCallTree, callState, runningCall } from './src/engine/callTree.ts';
import { recursiveReturns } from './src/engine/insight.ts';
import { detectStructures, structureOf, usedLength } from './src/engine/structures.ts';
import { layoutGraph } from './src/engine/graph.ts';
import { analyzeTrace, cellMoves, frameLine, frameVariables, inputLines, nextRunOf, runningCounts, stepOver } from './src/engine/traceFacts.ts';

const gdb = 'GCC/GDB: trạng thái trước khi thực thi dòng này.';
const at = (line: number, variables: Record<string, unknown>, callStack: any[] = [{ func: 'main', line }]) => ({ step: 0, line, event: 'line', detail: gdb, callStack, variables, changed: [], stdout: '' });

test('a swap through a temporary is seen once, when its second write lands', () => {
  const code = 'int main() {\n  int t = a[0];\n  a[0] = a[1];\n  a[1] = t;\n  return 0;\n}';
  const trace = [at(2, { a: [5, 3], t: null }), at(3, { a: [5, 3], t: 5 }), at(4, { a: [3, 3], t: 5 }), at(5, { a: [3, 5], t: 5 })];
  const facts = analyzeTrace(trace, code);
  assert.deepEqual(facts.map(f => f.swap), [undefined, undefined, undefined, { array: 'a', a: 0, b: 1 }]);
  assert.deepEqual(runningCounts(trace, facts).at(-1), { compares: 0, writes: 2, swaps: 1, maxDepth: 1 });
  assert.deepEqual([...cellMoves(trace[2], trace[1], code, 'a', undefined)], [[0, 1]], 'the copy slides from cell 1');
  assert.deepEqual([...cellMoves(trace[3], trace[2], code, 'a', facts[3].swap)], [[1, 0]]);
});

test('two unrelated writes are not a swap, and a pointer is not an array of characters', () => {
  const code = 'int main() {\n  a[0] = 9;\n  a[1] = 8;\n  p = q;\n}';
  const facts = analyzeTrace([at(2, { a: [5, 3], p: '0x10' }), at(3, { a: [9, 3], p: '0x10' }), at(4, { a: [9, 8], p: '0x10' }), at(5, { a: [9, 8], p: '0x2f' })], code);
  assert.ok(facts.every(f => !f.swap));
  assert.equal(facts.at(-1)!.writes, 0);
});

test('reading input counts as neither a write nor work', () => {
  const sample = SAMPLES.find(s => s.id === 'bubble-sort')!;
  const lines = inputLines(sample.code);
  assert.deepEqual([6, 8, 9].map(n => lines.has(n)), [true, true, true]);
  assert.ok(![11, 12, 13].some(n => lines.has(n)));
});

const FIB = 'int fib(int n) {\n    if (n < 2) {\n        return n;\n    }\n    return fib(n - 1) + fib(n - 2);\n}\nint main() {\n    cout << fib(2);\n}';
const call = (...ns: number[]) => [{ func: 'main', line: 8 }, ...ns.map(n => ({ func: 'fib', line: 2, params: { n } }))];
const fibTrace = [at(8, {}, call()), at(2, { n: 2 }, call(2)), at(5, { n: 2 }, call(2)), at(2, { n: 1 }, call(2, 1)), at(3, { n: 1 }, call(2, 1)), at(2, { n: 0 }, call(2, 0)), at(3, { n: 0 }, call(2, 0)), at(4, { n: 0 }, call(2, 0)), at(6, { n: 0 }, call(2, 0)), at(6, { n: 2 }, call(2)), at(9, {}, call())];

test('sibling calls at one depth are two nodes, and each return value is the right one', () => {
  const nodes = buildCallTree(fibTrace, FIB);
  assert.deepEqual(nodes.map(n => [n.func, n.params.n, n.parent, n.value]), [['main', undefined, null, undefined], ['fib', 2, 0, 1], ['fib', 1, 1, 1], ['fib', 0, 1, 0]]);
  assert.equal(nodes[1].work, '1 + 0');
  assert.equal(runningCall(nodes, 6), 3);
  assert.deepEqual(nodes.map(n => callState(n, 6, 3)), ['waiting', 'waiting', 'done', 'running']);
  assert.deepEqual([...recursiveReturns(fibTrace, FIB).values()].map(r => [r.call, r.value, r.caller]), [['fib(0)', 0, 'fib(2)'], ['fib(2)', 1, 'main']]);
});

test('containers are told apart by their declarations, and the learner can overrule', () => {
  const found = detectStructures('map<string,vector<int>> m;\npriority_queue<int,vector<int>,greater<int>> pq;\nvector<int> a(n), b;\nint f(vector<int>& c, stack<int> st){\n deque<int> d; set<int> s={1,2}; int dp[10][20], k, arr[5]={0}; int t = arr[2];\n vector<int> adj[10]; string w = "x";\n queue<pair<int,int>> q; for (int v : adj[0]) {} }');
  const kinds = Object.fromEntries(Object.entries(found).map(([k, v]) => [k, v.kind]));
  assert.deepEqual(kinds, { m: 'map', pq: 'priority-queue', a: 'vector', b: 'vector', c: 'vector', st: 'stack', d: 'deque', s: 'set', adj: 'matrix', q: 'queue', w: 'string', dp: 'matrix', arr: 'array' });
  assert.equal(found.pq.smallest, true);
  assert.equal(structureOf('a', found, { a: 'stack' })!.kind, 'stack');
  assert.equal(structureOf('a', found, { a: 'none' })!.kind, 'vector');
});

test('spare cells of a fixed array are found from the loop bounds', () => {
  const { code } = SAMPLES.find(s => s.id === 'bubble-sort')!;
  assert.deepEqual(usedLength(code, { n: 5 }, 'arr', 10), { size: 5, from: 'n' });
  assert.equal(usedLength(code, { n: 0 }, 'arr', 10), undefined, 'n is not read yet');
  assert.equal(usedLength(code, { n: 10 }, 'arr', 10), undefined);
  assert.deepEqual(usedLength('for (int i = 1; i <= n; i++) dp[i] = dp[i - 1];', { n: 4 }, 'dp', 100), { size: 5, from: 'n + 1' });
});

test('the two recorded GDB samples draw a list and a graph', () => {
  for (const sample of GDB_SAMPLES) assert.ok(GDB_TRACES[sample.id]?.trace.length > 20, sample.id);
  const list = GDB_SAMPLES.find(s => s.id === 'linked-list')!;
  const steps = compactTrace(withHeap(GDB_TRACES['linked-list'].trace), list.code);
  assert.equal(layoutHeap(steps.at(-2)!.heap, steps.at(-2)!.variables)?.nodes.length, 4);
  assert.match(GDB_TRACES['linked-list'].stdout, /40 30 20 10/);
  const bfs = GDB_TRACES['graph-bfs'].trace.find(e => e.variables.u === 2 && e.variables.v === 5)!;
  const view = layoutGraph(bfs, ['q'])!;
  assert.equal(view.edges.length, 6);
  assert.equal(view.nodes.find(n => n.id === 2)!.state, 'current');
  assert.equal(view.nodes.find(n => n.id === 5)!.state, 'looking');
  assert.equal(view.edges.filter(e => e.active).length, 1);
});

test('step over passes a whole call, or a whole loop', () => {
  assert.equal(stepOver(fibTrace, 0, FIB), 10, 'over fib(2)');
  assert.equal(stepOver(fibTrace, 2, FIB), 9, 'over both inner calls');
  const code = 'int main() {\n  int s = 0;\n  for (int i = 0; i < 2; i++) {\n    s += i;\n  }\n  return 0;\n}';
  const loop = [2, 3, 4, 3, 4, 3, 6].map(line => at(line, {}));
  assert.equal(stepOver(loop, 1, code), 6);
  assert.equal(stepOver(loop, 0, code), 1);
  assert.equal(stepOver(loop, 6, code), 6, 'stays on the last step');
  assert.equal(nextRunOf(loop, 2, 4), 4);
  assert.equal(nextRunOf(loop, 4, 4), undefined);
});

test('a waiting call keeps the variables it had when it paused', () => {
  assert.deepEqual(frameVariables(fibTrace, 6, 1), { n: 2 });
  assert.deepEqual(frameVariables(fibTrace, 6, 2), { n: 0 });
  assert.equal(frameVariables(fibTrace, 10, 1), undefined);
});

test('each waiting call points at the line that made its call, also in recorded samples', () => {
  const { code } = SAMPLES.find(s => s.id === 'factorial')!, trace = DEMO_TRACES.factorial.trace!;
  assert.deepEqual([0, 1, 2].map(i => frameLine(trace, 10, i, code)), [14, 8, 8]);
  assert.equal(frameLine(fibTrace, 6, 0, FIB), 8);
});
