import { expect, test } from 'vitest';
import added from '../added-drinks.json';
import raw from '../bar-data.json';
import { withAdditions } from '../src/domain/additions';
import { withPlainNames } from '../src/domain/names';
import { parseBarFile } from '../src/domain/schema';
import { find, freshSeed } from './seed';

test('no bottle or ingredient that ships with the app carries a remark in brackets', () => {
  const shipped = parseBarFile(withAdditions(raw, added));
  if (!shipped.ok) throw new Error(shipped.errors.join('\n'));
  const { bottles, ingredients } = withPlainNames(shipped.data);
  expect([...bottles, ...ingredients].filter((i) => i.name.includes('('))).toEqual([]);
});

test('a name someone typed is left alone', () => {
  const d = freshSeed();
  find(d.bottles, 'midori').name = 'Midori (gift)';
  expect(find(withPlainNames(d).bottles, 'midori').name).toBe('Midori (gift)');
});
