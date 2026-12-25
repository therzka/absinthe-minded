import { expect, test } from 'vitest';
import { formatAmount } from '../src/domain/amounts';
import type { Unit } from '../src/domain/schema';

test.each<[number, Unit, string]>([
  [0.25, 'oz', '¼ oz'],
  [1.5, 'oz', '1½ oz'],
  [3, 'oz', '3 oz'],
  [0.375, 'oz', '⅜ oz'],
  [2 / 3, 'oz', '⅔ oz'],
  [1.1, 'oz', '1.1 oz'],
  [1.999, 'oz', '2 oz'],
  [1, 'dash', '1 dash'],
  [2, 'dash', '2 dashes'],
  [6, 'leaf', '6 leaves'],
  [1, 'pinch', '1 pinch'],
  [2, 'tsp', '2 tsp'],
  [0.5, 'cup', '½ cup'],
  [2, 'cup', '2 cups'],
])('%f %s in ounces reads "%s"', (amount, unit, expected) => {
  expect(formatAmount(amount, unit, 'oz')).toBe(expected);
});

test('pieces are a bare count, because the ingredient name follows', () => {
  expect(formatAmount(0.5, 'piece', 'oz')).toBe('½');
});

test('a sliver of a cup becomes tablespoons', () => {
  expect(formatAmount(1 / 16, 'cup', 'oz')).toBe('1 tbsp');
});

test('millilitres use 30 ml to the ounce, to the nearest half', () => {
  expect(formatAmount(1.5, 'oz', 'ml')).toBe('45 ml');
  expect(formatAmount(0.25, 'oz', 'ml')).toBe('7.5 ml');
});

test('millilitres leave counts alone', () => {
  expect(formatAmount(2, 'dash', 'ml')).toBe('2 dashes');
});
