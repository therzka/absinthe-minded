import { expect, test } from 'vitest';
import { scaleRecipe } from '../src/domain/scaling';
import { find, freshSeed } from './seed';

const scaled = (id: string, servings: number) =>
  scaleRecipe(find(freshSeed().recipes, id), servings).map((i) => [i.ingredientId, i.amount, i.unit]);

test('Mai Tai for 4', () => {
  expect(scaled('mai-tai', 4)).toEqual([
    ['rum-aged', 4, 'oz'],
    ['rum-black', 4, 'oz'],
    ['lime-juice', 3, 'oz'],
    ['triple-sec', 2, 'oz'],
    ['orgeat', 2, 'oz'],
  ]);
});

test('a recipe that makes 4 doubles for 8', () => {
  const recipe = { ...find(freshSeed().recipes, 'mai-tai'), servings: 4 };
  expect(scaleRecipe(recipe, 8).map((i) => i.amount)).toEqual([2, 2, 1.5, 1, 1]);
});

test('scaling leaves the recipe itself alone', () => {
  const recipe = find(freshSeed().recipes, 'mai-tai');
  scaleRecipe(recipe, 4);
  expect(recipe.ingredients[0]!.amount).toBe(1);
});

test('rejects zero servings', () => {
  expect(() => scaleRecipe(find(freshSeed().recipes, 'mai-tai'), 0)).toThrow(RangeError);
});
