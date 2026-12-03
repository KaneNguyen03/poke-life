import { createHash } from 'node:crypto';

function withSortedKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withSortedKeys);
  if (typeof value !== 'object' || value === null) return value;
  const entries = Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return Object.fromEntries(entries.map(([key, item]) => [key, withSortedKeys(item)]));
}

export function requestHash(body: unknown): string {
  return createHash('sha256')
    .update(JSON.stringify(withSortedKeys(body)))
    .digest('hex');
}
