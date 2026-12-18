import { unquote } from './format.js';
import { requestStructuredOutput } from './openai.js';
import { requireText, selectModules } from './validation.js';

const PRIORITY_LEVELS = ['HIGH', 'MEDIUM', 'LOW'];
const MODEL = { name: 'gpt-4o-mini', temperature: 0.3 };

// functional, negative and edgeCase prompts are from the original app (recovered/code2.js);
// nonFunctional, blackBox and ui were not preserved and are written in the same style.
const MODULES = {
  functional: {
    name: 'Functional Test Cases',
    prompt: 'Generate functional test cases that verify core features and expected behavior. Cover positive flows, main user journeys, and feature interactions.',
  },
  nonFunctional: {
    name: 'Non-Functional Test Cases',
    prompt: 'Generate non-functional test cases that verify performance, security, usability, accessibility, reliability, and compatibility requirements.',
  },
  blackBox: {
    name: 'Black-Box Test Design Techniques',
    prompt: 'Generate test cases using black-box test design techniques: equivalence partitioning, boundary value analysis, decision tables, and state transitions. Name the technique used in each test case title.',
  },
  negative: {
    name: 'Negative Test Cases',
    prompt: 'Generate negative test cases that verify the system handles invalid input, error conditions, unauthorized access, and unexpected user behavior gracefully.',
  },
  edgeCase: {
    name: 'Edge Case Test Cases',
    prompt: 'Generate edge case test cases targeting boundary conditions, extreme values, empty inputs, maximum lengths, and unusual but valid input combinations.',
  },
  ui: {
    name: 'UI Test Cases',
    prompt: 'Generate UI test cases that verify layout, visual states, form validation messages, navigation, and responsiveness of the user interface.',
  },
};

export const TEST_CASE_MODULES = Object.keys(MODULES);

const TEST_CASES_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['testCases'],
  properties: {
    testCases: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'priority', 'description', 'preconditions', 'steps', 'reference'],
        properties: {
          title: { type: 'string' },
          priority: { type: 'string', enum: PRIORITY_LEVELS },
          description: { type: 'string', description: 'One sentence: what the test case verifies' },
          preconditions: { type: 'string' },
          steps: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['description', 'testData', 'expectedResult'],
              properties: {
                description: { type: 'string', description: 'The action to perform' },
                testData: { type: 'string', description: '"N/A" when no data is needed' },
                expectedResult: { type: 'string' },
              },
            },
          },
          reference: { type: 'string', description: 'Requirement numbers covered, e.g. "1.1, 1.3"' },
        },
      },
    },
  },
};

export function buildTestCasesPrompt(module) {
  return [
    'You are a test case engineer. Write test cases for the software requirements of a Jira issue, given as its title and description.',
    `\n## ${MODULES[module].name}\n${MODULES[module].prompt}`,
    '\nOutput rules:',
    '- At most 4 test cases, most important first; use an empty array when the requirements give nothing to test.',
    '- 2-5 concise steps per test case; testData is "N/A" when no data is needed.',
    '- priority: HIGH for core flows and data loss risks, MEDIUM for secondary flows, LOW otherwise.',
    '- reference lists the requirement numbers covered, or a short verbatim fragment when requirements are not numbered, without surrounding quotes.',
    '- Write all output in English.',
  ].join('\n');
}

async function generateModule(text, module, signal) {
  const result = await requestStructuredOutput({
    model: MODEL,
    schemaName: 'test_cases',
    schema: TEST_CASES_SCHEMA,
    system: buildTestCasesPrompt(module),
    user: text,
    maxTokens: 1_800,
    signal,
  });
  return (result.testCases ?? []).map((testCase) => ({ ...testCase, reference: unquote(testCase.reference) }));
}

export async function generateTestCases(payload) {
  const text = requireText(payload?.requirements);
  const modules = selectModules(payload?.modules, TEST_CASE_MODULES);
  // One OpenAI request per module, in parallel: each stays within its token limit, and the run takes as long as the slowest module.
  const lists = await Promise.all(modules.map((module) => generateModule(text, module, payload.signal)));
  const total = lists.reduce((sum, list) => sum + list.length, 0);
  return {
    summary: `Generated ${total} test cases across ${modules.length} module(s).`,
    ...Object.fromEntries(modules.map((module, index) => [module, lists[index]])),
  };
}
