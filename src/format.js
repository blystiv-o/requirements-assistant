// The frontend renders references as ref: "<reference>", so quotes from the model would be doubled.
export function unquote(value) {
  return typeof value === 'string' ? value.trim().replace(/^["'“”«»]+|["'“”«»]+$/g, '').trim() : value;
}
