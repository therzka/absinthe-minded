import { expect, test } from 'vitest';
import { mentions } from '../src/domain/text';

test('knows when text already says something', () => {
  expect(mentions('Stir, serve over ice, orange peel', 'orange peel')).toBe(true);
  expect(mentions('Campari (second bottle)', 'campari')).toBe(true);
  expect(mentions('Stir, strain', 'cherry')).toBe(false);
});
