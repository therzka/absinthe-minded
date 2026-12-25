import raw from '../bar-data.json';
import { parseBarFile, type BarFile } from '../src/domain/schema';

/** The unmodified JSON, before validation. */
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
