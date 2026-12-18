const MAX_TEXT_LENGTH = 20_000;

// What the model reads for an issue: the title says what the issue is about, the description holds the requirements.
export function requirementsText({ summary, description }) {
  return `Title: ${(summary ?? '').trim()}\n\nDescription:\n${(description ?? '').trim()}`;
}

// The exact text the model receives. Runs hash this, so "description changed" compares like with like.
export function normalizeText(text) {
  return typeof text === 'string' ? text.trim().slice(0, MAX_TEXT_LENGTH) : '';
}

export function requireText(text) {
  const normalized = normalizeText(text);
  if (normalized.length === 0) {
    throw new Error('Issue description is empty.');
  }
  return normalized;
}

export function selectModules(requested, keys) {
  if (requested === undefined) {
    return keys;
  }
  const selected = Array.isArray(requested) ? keys.filter((key) => requested.includes(key)) : [];
  if (selected.length === 0) {
    throw new Error('Select at least one module.');
  }
  return selected;
}
