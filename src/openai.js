const OPENAI_URL = 'https://api.openai.com/v1/chat/completions';

const outOfTime = () => new Error('OpenAI did not finish within the time given to the run.');

/**
 * @param model   { name, temperature? , reasoningEffort? }: each tool owns its model and the parameters that model accepts.
 *                Reasoning models reject temperature, older models reject reasoning_effort.
 * @param signal  AbortSignal of the whole run: the worker owns the time budget, so sequential requests share it.
 */
export async function requestStructuredOutput({ model, schemaName, schema, system, user, maxTokens, signal }) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY is not set. Run: forge variables set --encrypt OPENAI_API_KEY <key>, then forge deploy.');
  }

  const response = await fetch(OPENAI_URL, {
    signal,
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: model.name,
      max_completion_tokens: maxTokens,
      ...(model.temperature !== undefined && { temperature: model.temperature }),
      ...(model.reasoningEffort !== undefined && { reasoning_effort: model.reasoningEffort }),
      response_format: {
        type: 'json_schema',
        json_schema: { name: schemaName, strict: true, schema },
      },
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }),
  }).catch((error) => {
    throw error?.name === 'TimeoutError' ? outOfTime() : error;
  });

  // The signal also aborts reading the body: that is the run running out of time, not a malformed response.
  const body = await response.json().catch(() => {
    if (signal?.aborted) {
      throw outOfTime();
    }
    return null;
  });
  if (!response.ok) {
    throw new Error(`OpenAI API error: ${body?.error?.message ?? `HTTP ${response.status}`}`);
  }

  const choice = body?.choices?.[0];
  if (choice?.message?.refusal) {
    throw new Error(`OpenAI refused the request: ${choice.message.refusal}`);
  }
  if (choice?.finish_reason === 'length') {
    throw new Error('OpenAI response was cut off. Try fewer modules or shorter requirements.');
  }
  try {
    return JSON.parse(choice.message.content);
  } catch {
    throw new Error('OpenAI returned a response that is not valid JSON.');
  }
}
