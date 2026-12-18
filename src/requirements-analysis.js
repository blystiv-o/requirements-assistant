import { unquote } from './format.js';
import { requestStructuredOutput } from './openai.js';
import { requireText, selectModules } from './validation.js';

const IMPACT_LEVELS = ['HIGH', 'MEDIUM', 'LOW'];

// Reasoning is what improves the findings: this model's default effort is none, so it is set explicitly.
// No temperature: reasoning models reject it or accept it only with reasoning turned off.
const MODEL = { name: 'gpt-5.4-mini', reasoningEffort: 'medium' };
// A ceiling, not a target: reasoning tokens count towards it. OpenAI advises reserving at least 25,000 for reasoning and output.
const MAX_TOKENS = 25_000;

// Module names and prompts are from the original app (recovered/code1.js).
const MODULES = {
  gaps: {
    name: 'Gaps',
    prompt: 'Identify missing requirement details, incomplete logic, undefined conditions, absent business rules, unspecified edge cases, and any gaps that could block development or testing. Focus only on gaps.',
  },
  inconsistencies: {
    name: 'Logical Inconsistencies',
    prompt: 'Identify logical inconsistencies, contradictions, conflicting rules, mutually exclusive statements, and unclear behavior caused by conflicting requirements. Focus only on inconsistencies.',
  },
  questions: {
    name: 'Clarifying Questions',
    prompt: 'Identify vague quantifiers, unclear references, polysemous terms, implicit assumptions, and any formulations that allow multiple valid interpretations. Focus only on ambiguity.',
  },
  assumptions: {
    name: 'Assumptions',
    prompt: 'Identify assumptions that a developer or tester would likely make due to missing, incomplete, or ambiguous information. Focus only on assumptions.',
  },
};

export const ANALYSIS_MODULES = Object.keys(MODULES);

// Assumptions overlap gaps (missing information) and questions (ambiguity) by definition.
// When they run together, a point an assumption already states is reported once, in Assumptions.
const COVERED_BY_ASSUMPTIONS = ['gaps', 'questions'];

function assumptionsRules(modules) {
  const covered = modules.includes('assumptions') ? modules.filter((key) => COVERED_BY_ASSUMPTIONS.includes(key)) : [];
  if (covered.length === 0) {
    return [];
  }
  const names = covered.map((key) => MODULES[key].name).join(' or ');
  return [
    `- When an Assumptions finding states the likely guess for a missing or ambiguous point, do not repeat that point in ${names}, even in other words; if it covers only part of a problem, report the rest there.`,
    `- Put a problem in Assumptions only if a developer or tester would likely proceed on one specific guess; when no single likely guess exists, it belongs in ${names} instead.`,
  ];
}

const FINDING_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['title', 'impact', 'reference'],
  properties: {
    title: { type: 'string', description: 'Short, specific title of the finding' },
    impact: { type: 'string', enum: IMPACT_LEVELS },
    reference: { type: 'string', description: 'Requirement numbers or a short verbatim quote the finding refers to' },
  },
};

export function buildAnalysisSchema(modules) {
  return {
    type: 'object',
    additionalProperties: false,
    required: ['summary', ...modules],
    properties: {
      summary: { type: 'string' },
      ...Object.fromEntries(modules.map((key) => [key, { type: 'array', items: FINDING_SCHEMA }])),
    },
  };
}

export function buildAnalysisPrompt(modules) {
  return [
    'You are a requirements analyst. Analyze the software requirements from a Jira issue description.',
    'Run each analysis module below and return its findings under the module key.',
    ...modules.map((key) => `\n## ${MODULES[key].name} (key: ${key})\n${MODULES[key].prompt}`),
    '\nOutput rules:',
    '- At most 10 findings per module, most important first; use an empty array when there are none.',
    ...assumptionsRules(modules),
    '- "reference" is the requirement number or a short verbatim fragment the finding is based on, without surrounding quotes.',
    '- impact: HIGH blocks development or testing, MEDIUM causes rework, LOW is minor.',
    '- summary: 2-3 sentences on what the requirements cover and the main problems found.',
    '- Write all output in English.',
  ].join('\n');
}

export async function analyzeRequirements(payload) {
  const text = requireText(payload?.requirements);
  const modules = selectModules(payload?.modules, ANALYSIS_MODULES);
  const result = await requestStructuredOutput({
    model: MODEL,
    schemaName: 'requirements_analysis',
    schema: buildAnalysisSchema(modules),
    system: buildAnalysisPrompt(modules),
    user: text,
    maxTokens: MAX_TOKENS,
    signal: payload?.signal,
  });
  for (const key of modules) {
    result[key] = (result[key] ?? []).map((finding) => ({ ...finding, reference: unquote(finding.reference) }));
  }
  return result;
}
