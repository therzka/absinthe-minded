import { expect, test } from 'vitest';
import { withPlainNames } from '../src/domain/names';
import { find, freshSeed } from './seed';

test('no bottle or ingredient that ships with the app carries a remark in brackets', () => {
  const { bottles, ingredients } = withPlainNames(freshSeed());
  expect([...bottles, ...ingredients].filter((i) => i.name.includes('('))).toEqual([]);
});

test('a name someone typed is left alone', () => {
  const d = freshSeed();
  find(d.bottles, 'midori').name = 'Midori (gift)';
  expect(find(withPlainNames(d).bottles, 'midori').name).toBe('Midori (gift)');
});
