import raw from './sample-bar.json';
import { parseBarFile, type BarFile } from '../src/domain/schema';

/**
 * A fixed bar for the tests, as JSON before validation. It is separate from bar-data.json,
 * so the bar that ships with the app can change without breaking them.
 */
export const rawSeed: unknown = raw;

/** A fresh, validated copy each time, so a test can edit it freely. */
export function freshSeed(): BarFile {
  const result = parseBarFile(structuredClone(raw));
  if (!result.ok) throw new Error(result.errors.join('\n'));
  return result.data;
}

export function find<T extends { id: string }>(rows: T[], id: string): T {
  const row = rows.find((r) => r.id === id);
  if (!row) throw new Error(`No record with id ${id}`);
  return row;
}
