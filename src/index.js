import { isForgePlatformError } from '@forge/api';
import { Queue } from '@forge/events';
import { kvs } from '@forge/kvs';
import Resolver from '@forge/resolver';
import { readIssue } from './jira.js';
import { createRuns } from './runs.js';

// Must match the queue of the run-consumer module in manifest.yml.
const RUNS_QUEUE = 'ai-runs';

const runs = createRuns({
  store: kvs,
  queue: new Queue({ key: RUNS_QUEUE }),
  readIssue,
});

const resolver = new Resolver();

// The issue and the panel come from the Forge context, not from the browser.
resolver.define('startRun', ({ payload, context }) => respond(() => runs.startRun({
  moduleKey: context.moduleKey,
  issueId: issueIdOf(context),
  accountId: context.accountId,
  modules: payload?.modules,
})));
resolver.define('getRun', ({ context }) => respond(() => runs.getRun({
  moduleKey: context.moduleKey,
  issueId: issueIdOf(context),
})));

function issueIdOf(context) {
  const issueId = context?.extension?.issue?.id;
  if (!issueId) {
    throw new Error('Open this panel on a Jira issue.');
  }
  return issueId;
}

// The frontend expects { result } on success and { error } on failure.
// Forge platform errors are rethrown: the runtime turns a missing user consent into the "Allow access" prompt.
async function respond(task) {
  try {
    return { result: await task() };
  } catch (error) {
    if (error instanceof Error && isForgePlatformError(error)) {
      throw error;
    }
    console.error(error);
    return { error: error instanceof Error ? error.message : 'Unexpected error' };
  }
}

export const handler = resolver.getDefinitions();

// Consumer of the ai-runs queue: a plain function, not a Resolver.
export const runWorker = (event) => runs.processRun(event);
