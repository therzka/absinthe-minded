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

test('Melon Glitter Drop for 8 doubles, because the recipe makes 4', () => {
  expect(scaled('melon-glitter-drop', 8).map(([, amount]) => amount)).toEqual([4, 4, 2, 2]);
});

test('scaling leaves the recipe itself alone', () => {
  const recipe = find(freshSeed().recipes, 'mai-tai');
  scaleRecipe(recipe, 4);
  expect(recipe.ingredients[0]!.amount).toBe(1);
});

test('rejects zero servings', () => {
  expect(() => scaleRecipe(find(freshSeed().recipes, 'mai-tai'), 0)).toThrow(RangeError);
});
