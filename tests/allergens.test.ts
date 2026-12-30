import { expect, test } from 'vitest';
import { allergensFor, isFreeOf } from '../src/domain/allergens';
import { matchRecipe } from '../src/domain/matching';
import { find, freshSeed } from './seed';

test.each([['tree-nuts', 9], ['dairy', 10]] as const)('%s: %i seed recipes are unsafe', (allergen, expected) => {
  const d = freshSeed();
  const unsafe = d.recipes.filter((r) => !isFreeOf(allergen, allergensFor(r, d.ingredients)));
  expect(unsafe).toHaveLength(expected);
});

test('keeps "contains" apart from "may contain"', () => {
  const d = freshSeed();
  expect(allergensFor(find(d.recipes, 'mai-tai'), d.ingredients)).toEqual({ contains: ['tree-nuts'], mayContain: [] });
  expect(allergensFor(find(d.recipes, 'rum-swizzle'), d.ingredients)).toEqual({ contains: [], mayContain: ['tree-nuts'] });
});

test('"contains" wins when a recipe has both', () => {
  const d = freshSeed();
  expect(allergensFor(find(d.recipes, 'rhino-hot-chocolate'), d.ingredients)).toEqual({ contains: ['dairy'], mayContain: [] });
});

test('includes the ingredient a swap would pour', () => {
  const d = freshSeed();
  find(d.ingredients, 'grand-marnier').contains = ['tree-nuts'];
  const jasmine = find(d.recipes, 'jasmine');
  expect(allergensFor(jasmine, d.ingredients).contains).toEqual([]);
  expect(allergensFor(jasmine, d.ingredients, matchRecipe(jasmine, d)).contains).toEqual(['tree-nuts']);
});
