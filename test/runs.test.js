import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, test } from 'node:test';
import { RUN_BUDGET_MS, STALE_AFTER_MS, WORKER_TIMEOUT_SECONDS, createRuns, toolForModule } from '../src/runs.js';

const ANALYZER = 'requirements-analyzer-panel';
const TEST_CASES = 'test-cases-panel';
const ISSUE = '10001';
const ALICE = 'account-alice';

const originalFetch = globalThis.fetch;
const originalKey = process.env.OPENAI_API_KEY;

beforeEach(() => {
  process.env.OPENAI_API_KEY = 'test-key';
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  process.env.OPENAI_API_KEY = originalKey;
});

function setup({ summary = 'To-do list', description = 'Requirements', pushFails = false } = {}) {
  const data = new Map();
  const store = {
    data,
    sets: [],
    async get(key) {
      return structuredClone(data.get(key));
    },
    async set(key, value, options) {
      store.sets.push({ key, value, options });
      data.set(key, structuredClone(value));
    },
  };
  const queue = {
    pushed: [],
    async push(event) {
      if (pushFails) throw new Error('queue down');
      queue.pushed.push(event);
      return { jobId: 'job-1' };
    },
  };
  const clock = { time: Date.parse('2026-12-04T10:00:00Z') };
  const issue = { summary, description };
  let ids = 0;
  const runs = createRuns({
    store,
    queue,
    readIssue: async () => ({ ...issue }),
    now: () => clock.time,
    newId: () => `run-${++ids}`,
  });
  return { runs, store, queue, clock, issue };
}

function mockOpenAI(content) {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ ...JSON.parse(init.body), signal: init.signal });
    return { ok: true, status: 200, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(content) } }] }) };
  };
  return calls;
}

const start = (runs, overrides = {}) =>
  runs.startRun({ moduleKey: ANALYZER, issueId: ISSUE, accountId: ALICE, modules: ['gaps'], ...overrides });

test('the worker timeout in code matches manifest.yml and leaves time to save the outcome', () => {
  const manifest = readFileSync(new URL('../manifest.yml', import.meta.url), 'utf8');
  const [, seconds] = manifest.match(/key: run-worker\n(?:\s+\w+: .*\n)*?\s+timeoutSeconds: (\d+)/);
  assert.equal(Number(seconds), WORKER_TIMEOUT_SECONDS);
  assert.ok(WORKER_TIMEOUT_SECONDS <= 900);
  assert.ok(RUN_BUDGET_MS < WORKER_TIMEOUT_SECONDS * 1_000);
});

test('the panel decides the tool, unknown panels are rejected', () => {
  assert.equal(toolForModule(ANALYZER), 'analyzer');
  assert.equal(toolForModule(TEST_CASES), 'testCases');
  assert.throws(() => toolForModule('other-panel'), /Unknown panel/);
});

test('startRun stores a running run and the latest pointer, then queues the title and description', async () => {
  const { runs, store, queue } = setup({ description: '  Requirements  ' });

  const run = await start(runs, { modules: ['questions', 'gaps', 'bogus'] });

  assert.deepEqual(run, {
    runId: 'run-1',
    status: 'running',
    modules: ['gaps', 'questions'],
    startedAt: '2026-12-04T10:00:00.000Z',
    finishedAt: undefined,
    result: undefined,
    error: undefined,
  });
  assert.equal(store.data.get(`latest:analyzer:${ISSUE}`), 'run-1');
  assert.equal(store.data.get('run:run-1').issueId, ISSUE);
  assert.equal(store.data.get('run:run-1').startedBy, ALICE);
  assert.match(store.data.get('run:run-1').inputHash, /^[0-9a-f]{64}$/);
  assert.ok(store.sets.every(({ options }) => options.ttl.value === 365 && options.ttl.unit === 'DAYS'));
  assert.deepEqual(queue.pushed, [{ body: { runId: 'run-1', requirements: 'Title: To-do list\n\nDescription:\nRequirements' } }]);
});

test('startRun rejects an empty description, even with a title, or no modules without storing or queuing anything', async () => {
  const { runs, store, queue } = setup({ summary: 'To-do list', description: '   ' });
  await assert.rejects(start(runs), /description is empty/);

  const other = setup();
  await assert.rejects(start(other.runs, { modules: [] }), /at least one module/);

  assert.equal(store.sets.length + other.store.sets.length, 0);
  assert.equal(queue.pushed.length + other.queue.pushed.length, 0);
});

test('startRun joins a run that is still going and starts a new one once it is stale', async () => {
  const { runs, store, queue, clock } = setup();
  const first = await start(runs);

  const second = await runs.startRun({ moduleKey: ANALYZER, issueId: ISSUE, accountId: 'account-bob', modules: ['questions'] });
  assert.equal(second.runId, first.runId);
  assert.equal(store.data.get(`run:${first.runId}`).startedBy, ALICE);
  assert.equal(queue.pushed.length, 1);

  clock.time += STALE_AFTER_MS + 1;
  const third = await start(runs);
  assert.equal(third.runId, 'run-2');
  assert.equal(queue.pushed.length, 2);
});

test('runs of the two panels are kept apart', async () => {
  const { runs } = setup();
  await start(runs);
  const generator = await start(runs, { moduleKey: TEST_CASES, modules: ['functional'] });
  assert.equal(generator.runId, 'run-2');
  assert.equal(await runs.getRun({ moduleKey: TEST_CASES, issueId: '99999' }), null);
});

test('a run that could not be queued is stored as failed', async () => {
  const { runs, store } = setup({ pushFails: true });

  const run = await start(runs);

  assert.equal(run.status, 'failed');
  assert.match(run.error, /Could not start the run/);
  assert.equal(store.data.get('run:run-1').status, 'failed');
});

test('getRun reports a running run past the worker timeout as failed', async () => {
  const { runs, clock } = setup();
  await start(runs);

  assert.equal((await runs.getRun({ moduleKey: ANALYZER, issueId: ISSUE })).status, 'running');
  clock.time += STALE_AFTER_MS + 1;
  const run = await runs.getRun({ moduleKey: ANALYZER, issueId: ISSUE });
  assert.equal(run.status, 'failed');
  assert.match(run.error, /timed out/);
});

test('the worker stores the result, and getRun tells whether the title or description changed since', async () => {
  const { runs, queue, issue, clock } = setup();
  const calls = mockOpenAI({ summary: 'S', gaps: [{ title: 'Gap', impact: 'HIGH', reference: '"1.1"' }] });
  await start(runs);
  clock.time += 40_000;

  await runs.processRun(queue.pushed[0]);

  assert.equal(calls.length, 1);
  assert.equal(calls[0].messages[1].content, 'Title: To-do list\n\nDescription:\nRequirements');
  assert.ok(calls[0].signal instanceof AbortSignal);
  const run = await runs.getRun({ moduleKey: ANALYZER, issueId: ISSUE });
  assert.equal(run.status, 'done');
  assert.equal(run.finishedAt, '2026-12-04T10:00:40.000Z');
  assert.deepEqual(run.result, { summary: 'S', gaps: [{ title: 'Gap', impact: 'HIGH', reference: '1.1' }] });
  assert.equal(run.issueChanged, false);

  issue.summary = 'To-do list, renamed';
  assert.equal((await runs.getRun({ moduleKey: ANALYZER, issueId: ISSUE })).issueChanged, true);
  issue.summary = 'To-do list';
  issue.description = 'Requirements, edited';
  assert.equal((await runs.getRun({ moduleKey: ANALYZER, issueId: ISSUE })).issueChanged, true);
});

test('requirements longer than the limit are not reported as changed', async () => {
  // Whitespace right at the cut: hashing the cut text again would trim it and never match.
  const prefix = 'Title: T\n\nDescription:\n';
  const { runs, queue } = setup({ summary: 'T', description: `${'a'.repeat(19_999 - prefix.length)} ${'b'.repeat(100)}` });
  mockOpenAI({ summary: 'S', gaps: [] });
  await start(runs);
  await runs.processRun(queue.pushed[0]);

  assert.equal((await runs.getRun({ moduleKey: ANALYZER, issueId: ISSUE })).issueChanged, false);
});

test('the worker stores AI errors as a failed run', async () => {
  const { runs, queue } = setup();
  globalThis.fetch = async () => ({ ok: false, status: 401, json: async () => ({ error: { message: 'Incorrect API key provided' } }) });
  await start(runs);

  await runs.processRun(queue.pushed[0]);

  const run = await runs.getRun({ moduleKey: ANALYZER, issueId: ISSUE });
  assert.equal(run.status, 'failed');
  assert.match(run.error, /Incorrect API key provided/);
});

test('the worker does not call the AI again for a redelivered event or a finished run', async () => {
  const { runs, queue, store } = setup();
  const calls = mockOpenAI({ summary: 'S', gaps: [] });
  await start(runs);

  await runs.processRun({ ...queue.pushed[0], retryContext: { retryCount: 1, retryReason: 'FUNCTION_TIME_OUT' } });
  assert.equal(calls.length, 0);
  assert.equal(store.data.get('run:run-1').status, 'failed');

  const writes = store.sets.length;
  await runs.processRun(queue.pushed[0]);
  assert.equal(calls.length, 0);
  assert.equal(store.sets.length, writes);
});

test('the worker never throws, so Forge does not redeliver the event', async () => {
  const { runs, queue, store } = setup();
  mockOpenAI({ summary: 'S', gaps: [] });
  await start(runs);
  store.set = async () => {
    throw new Error('storage down');
  };

  await runs.processRun(queue.pushed[0]);
  await runs.processRun(undefined);
});
