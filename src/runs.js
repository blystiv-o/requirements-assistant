import { createHash, randomUUID } from 'node:crypto';
import { ANALYSIS_MODULES, analyzeRequirements } from './requirements-analysis.js';
import { TEST_CASE_MODULES, generateTestCases } from './test-cases.js';
import { normalizeText, requireText, requirementsText, selectModules } from './validation.js';

// A run is one analysis or generation for one issue. The panel starts it and reads it back;
// the queue worker does the AI call, so the 25 s UI resolver timeout no longer applies.
//
// Storage keys, each with a single writer:
//   latest:<tool>:<issueId> -> runId   written by startRun only
//   run:<runId>             -> Run     written by startRun (running), then by the worker of that run (done | failed)

// Must match timeoutSeconds of the run-worker function in manifest.yml (Forge allows up to 900 for queue consumers).
export const WORKER_TIMEOUT_SECONDS = 300;
// The AI calls of one run get this budget; the rest of the worker time is for saving the outcome.
export const RUN_BUDGET_MS = (WORKER_TIMEOUT_SECONDS - 30) * 1_000;
// A run still "running" after this is treated as failed: the worker cannot be alive any more.
export const STALE_AFTER_MS = (WORKER_TIMEOUT_SECONDS + 60) * 1_000;
// Removes runs of deleted issues without a trigger. One year is the KVS maximum.
const TTL = { value: 365, unit: 'DAYS' };

const TOOLS = {
  analyzer: { modules: ANALYSIS_MODULES, run: analyzeRequirements },
  testCases: { modules: TEST_CASE_MODULES, run: generateTestCases },
};

// The panel a request comes from decides the tool, so the browser cannot pick another one.
const TOOL_BY_MODULE_KEY = {
  'requirements-analyzer-panel': 'analyzer',
  'test-cases-panel': 'testCases',
};

export function toolForModule(moduleKey) {
  const tool = TOOL_BY_MODULE_KEY[moduleKey];
  if (!tool) {
    throw new Error(`Unknown panel: ${moduleKey}`);
  }
  return tool;
}

const latestKey = (tool, issueId) => `latest:${tool}:${issueId}`;
const runKey = (runId) => `run:${runId}`;
const hashText = (text) => createHash('sha256').update(normalizeText(text)).digest('hex');

/**
 * @param store            { get(key), set(key, value, options) }: @forge/kvs in production
 * @param queue            { push({ body }) }: @forge/events Queue in production
 * @param readIssue        (issueId) => Promise<{ summary, description }>: title and description as plain text, read as the user
 */
export function createRuns({ store, queue, readIssue, now = Date.now, newId = randomUUID }) {
  const isStale = (run) => run.status === 'running' && now() - Date.parse(run.startedAt) > STALE_AFTER_MS;
  const save = (run) => store.set(runKey(run.runId), run, { ttl: TTL });
  const finish = (run, outcome) => ({ ...run, ...outcome, finishedAt: new Date(now()).toISOString() });

  async function latestRun(tool, issueId) {
    const runId = await store.get(latestKey(tool, issueId));
    return runId ? store.get(runKey(runId)) : undefined;
  }

  // What the panel sees: no issue id, hash, tool or starter, and stale runs shown as failed.
  function view(run, extra = {}) {
    const shown = isStale(run) ? { ...run, status: 'failed', error: 'The run timed out. Try again.' } : run;
    const { runId, status, modules, startedAt, finishedAt, result, error } = shown;
    return { runId, status, modules, startedAt, finishedAt, result, error, ...extra };
  }

  async function startRun({ moduleKey, issueId, accountId, modules }) {
    const tool = toolForModule(moduleKey);
    const current = await latestRun(tool, issueId);
    if (current?.status === 'running' && !isStale(current)) {
      // A second click, or another user, joins the run that is already going.
      return view(current);
    }

    const selected = selectModules(modules, TOOLS[tool].modules);
    const issue = await readIssue(issueId);
    // A title alone is not requirements.
    requireText(issue.description);
    const text = requirementsText(issue);
    const requirements = requireText(text);
    const run = {
      runId: newId(),
      tool,
      issueId,
      status: 'running',
      modules: selected,
      startedAt: new Date(now()).toISOString(),
      startedBy: accountId,
      inputHash: hashText(text),
    };
    await save(run);
    await store.set(latestKey(tool, issueId), run.runId, { ttl: TTL });

    try {
      await queue.push({ body: { runId: run.runId, requirements } });
    } catch (error) {
      console.error(`Run ${run.runId}: could not queue`, error);
      const failed = finish(run, { status: 'failed', error: 'Could not start the run. Try again.' });
      await save(failed);
      return view(failed);
    }
    return view(run);
  }

  async function getRun({ moduleKey, issueId }) {
    const run = await latestRun(toolForModule(moduleKey), issueId);
    if (!run) {
      return null;
    }
    if (run.status !== 'done') {
      return view(run);
    }
    const issueChanged = hashText(requirementsText(await readIssue(issueId))) !== run.inputHash;
    return view(run, { issueChanged });
  }

  // Queue consumer. It never throws: a thrown error or a timeout makes Forge redeliver the event,
  // which would call OpenAI again for a result nobody asked for.
  async function processRun(event) {
    const { runId, requirements } = event?.body ?? {};
    try {
      const run = runId && (await store.get(runKey(runId)));
      if (!run || run.status !== 'running') {
        return;
      }
      if (event.retryContext || isStale(run)) {
        await save(finish(run, { status: 'failed', error: 'The run was interrupted. Try again.' }));
        return;
      }

      let outcome;
      try {
        const signal = AbortSignal.timeout(RUN_BUDGET_MS);
        outcome = { status: 'done', result: await TOOLS[run.tool].run({ requirements, modules: run.modules, signal }) };
      } catch (error) {
        console.error(`Run ${runId}: failed`, error);
        outcome = { status: 'failed', error: error instanceof Error ? error.message : 'Unexpected error' };
      }
      await save(finish(run, outcome));
    } catch (error) {
      console.error(`Run ${runId}: could not be processed`, error);
    }
  }

  return { startRun, getRun, processRun };
}
