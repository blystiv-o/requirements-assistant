import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { requireText, requirementsText, selectModules } from '../src/validation.js';
import { ANALYSIS_MODULES, analyzeRequirements, buildAnalysisSchema } from '../src/requirements-analysis.js';
import { TEST_CASE_MODULES, generateTestCases } from '../src/test-cases.js';

const originalFetch = globalThis.fetch;
const originalKey = process.env.OPENAI_API_KEY;

afterEach(() => {
  globalThis.fetch = originalFetch;
  process.env.OPENAI_API_KEY = originalKey;
});

function mockOpenAI(respond) {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    calls.push({ url, body, headers: init.headers, signal: init.signal });
    const { content, status = 200, finishReason = 'stop', error } = respond(body);
    const payload = status === 200
      ? { choices: [{ finish_reason: finishReason, message: { content: JSON.stringify(content) } }] }
      : { error: { message: error } };
    return { ok: status === 200, status, json: async () => payload };
  };
  return calls;
}

test('requireText rejects empty text and trims input', () => {
  assert.throws(() => requireText('   '), /description is empty/);
  assert.throws(() => requireText(undefined), /description is empty/);
  assert.equal(requireText('  req  '), 'req');
  assert.equal(requireText('x'.repeat(20_050)).length, 20_000);
});

test('selectModules defaults to all, keeps canonical order and rejects empty selection', () => {
  assert.deepEqual(selectModules(undefined, ANALYSIS_MODULES), ['gaps', 'inconsistencies', 'questions', 'assumptions']);
  assert.deepEqual(selectModules(['questions', 'gaps', 'bogus'], ANALYSIS_MODULES), ['gaps', 'questions']);
  assert.throws(() => selectModules([], ANALYSIS_MODULES), /at least one module/);
  assert.throws(() => selectModules('gaps', ANALYSIS_MODULES), /at least one module/);
});

test('module keys match the recovered frontend', () => {
  assert.deepEqual(TEST_CASE_MODULES, ['functional', 'nonFunctional', 'blackBox', 'negative', 'edgeCase', 'ui']);
});

test('analysis schema requires summary and exactly the selected modules', () => {
  const schema = buildAnalysisSchema(['gaps', 'questions']);
  assert.deepEqual(schema.required, ['summary', 'gaps', 'questions']);
  assert.deepEqual(Object.keys(schema.properties), ['summary', 'gaps', 'questions']);
  assert.deepEqual(schema.properties.gaps.items.required, ['title', 'impact', 'reference']);
});

test('analyzeRequirements makes one reasoning request and returns the findings with unquoted references', async () => {
  process.env.OPENAI_API_KEY = 'test-key';
  const calls = mockOpenAI(() => ({
    content: { summary: 'S', inconsistencies: [{ title: 'Contradiction', impact: 'HIGH', reference: '"1.4 and 1.5"' }] },
  }));
  const signal = AbortSignal.timeout(60_000);

  const result = await analyzeRequirements({ requirements: 'To-do app', modules: ['inconsistencies'], signal });

  assert.deepEqual(result, {
    summary: 'S',
    inconsistencies: [{ title: 'Contradiction', impact: 'HIGH', reference: '1.4 and 1.5' }],
  });
  assert.equal(calls.length, 1);
  const [{ url, headers, body }] = calls;
  assert.equal(url, 'https://api.openai.com/v1/chat/completions');
  assert.equal(headers.Authorization, 'Bearer test-key');
  assert.equal(calls[0].signal, signal);
  assert.equal(body.model, 'gpt-5.4-mini');
  assert.equal(body.reasoning_effort, 'medium');
  assert.equal('temperature' in body, false);
  assert.equal(body.max_completion_tokens, 25_000);
  assert.equal(body.response_format.json_schema.strict, true);
  assert.match(body.messages[0].content, /Analyze the software requirements from a Jira issue description\./);
  assert.match(body.messages[0].content, /## Logical Inconsistencies \(key: inconsistencies\)\nIdentify logical inconsistencies/);
  assert.doesNotMatch(body.messages[0].content, /## Gaps/);
  assert.equal(body.messages[1].content, 'To-do app');
});

test('requirementsText gives the model the issue title and description, labelled', () => {
  assert.equal(
    requirementsText({ summary: ' To-do list ', description: '\n1.1 The user can create a task.\n' }),
    'Title: To-do list\n\nDescription:\n1.1 The user can create a task.',
  );
});

test('generateTestCases makes one request per module and builds the summary', async () => {
  process.env.OPENAI_API_KEY = 'test-key';
  const testCase = {
    title: 'Create task',
    priority: 'HIGH',
    description: 'd',
    preconditions: 'p',
    steps: [{ description: 'Submit', testData: 'N/A', expectedResult: 'Created' }],
    reference: '1.1',
  };
  const calls = mockOpenAI((body) => ({
    content: {
      testCases: body.messages[0].content.includes('negative test cases') ? [] : [{ ...testCase, reference: '“1.1”' }],
    },
  }));

  const result = await generateTestCases({ requirements: 'req', modules: ['negative', 'functional'] });

  assert.equal(calls.length, 2);
  assert.ok(calls.every(({ body }) => body.model === 'gpt-4o-mini' && body.temperature === 0.3 && !('reasoning_effort' in body)));
  assert.deepEqual(result, {
    summary: 'Generated 1 test cases across 2 module(s).',
    functional: [testCase],
    negative: [],
  });
});

test('surfaces OpenAI errors, truncation and a missing key', async () => {
  process.env.OPENAI_API_KEY = 'test-key';
  mockOpenAI(() => ({ status: 401, error: 'Incorrect API key provided' }));
  await assert.rejects(analyzeRequirements({ requirements: 'req' }), /OpenAI API error: Incorrect API key provided/);

  mockOpenAI(() => ({ content: { summary: 'S' }, finishReason: 'length' }));
  await assert.rejects(analyzeRequirements({ requirements: 'req' }), /cut off/);

  delete process.env.OPENAI_API_KEY;
  await assert.rejects(generateTestCases({ requirements: 'req' }), /OPENAI_API_KEY is not set/);
});

test('a run that runs out of time fails with a timeout message, also while the body is read', async () => {
  process.env.OPENAI_API_KEY = 'test-key';
  globalThis.fetch = async () => {
    throw new DOMException('The operation was aborted due to timeout', 'TimeoutError');
  };
  await assert.rejects(analyzeRequirements({ requirements: 'req' }), /did not finish within the time given to the run/);

  const signal = AbortSignal.abort(new DOMException('timeout', 'TimeoutError'));
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => { throw signal.reason; } });
  await assert.rejects(analyzeRequirements({ requirements: 'req', signal }), /did not finish within the time given to the run/);
});
