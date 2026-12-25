import { expect, test } from 'vitest';
import { matchRecipe } from '../src/domain/matching';
import { planPour } from '../src/domain/pour';
import type { BarFile } from '../src/domain/schema';
import { find, freshSeed } from './seed';

function pour(d: BarFile, recipeId: string, ingredientId: string, servings = 1) {
  const recipe = find(d.recipes, recipeId);
  return planPour(recipe, matchRecipe(recipe, d), servings).find((l) => l.ingredientId === ingredientId)!;
}

test('names the first preferred bottle', () => {
  expect(pour(freshSeed(), 'margarita', 'tequila').bottle?.id).toBe('green-swing-top-tequila');
});

test('moves to the next preferred bottle when the first is finished', () => {
  const d = freshSeed();
  find(d.bottles, 'green-swing-top-tequila').status = 'finished';
  expect(pour(d, 'margarita', 'tequila').bottle?.id).toBe('milagro-silver');
});

test('falls back to another match, never to a bottle kept out of mixing', () => {
  const d = freshSeed();
  for (const id of ['mount-gay-eclipse', 'rl-seales-12']) find(d.bottles, id).status = 'finished';
  expect(pour(d, 'jungle-bird', 'rum-aged').bottle?.id).toBe('bacardi-aged');
});

test('with no preference, picks a confirmed bottle over an unconfirmed one', () => {
  const d = freshSeed();
  find(d.bottles, 'wild-turkey-101-bourbon').needsReview = true;
  expect(pour(d, 'gold-rush', 'whiskey-bourbon').bottle?.id).toBe('makers-mark');
});

test('a swap pours the substitute and applies its ratio', () => {
  const d = freshSeed();
  d.substitutions[0]!.ratio = 2;
  const line = pour(d, 'jasmine', 'triple-sec', 4);
  expect(line.bottle?.id).toBe('grand-marnier');
  expect(line.amount).toBe(2);
});

test('pantry items have no bottle', () => {
  expect(pour(freshSeed(), 'jasmine', 'lemon-juice').bottle).toBeNull();
});
