import type { Recipe, RecipeIngredient } from './schema';

/** Amounts for the given number of drinks. Recipe amounts are for `recipe.servings`, not for one. */
export function scaleRecipe(recipe: Recipe, servings: number): RecipeIngredient[] {
  if (!(servings > 0)) throw new RangeError(`Servings must be more than 0, got ${servings}`);
  return recipe.ingredients.map((line) => ({ ...line, amount: (line.amount * servings) / recipe.servings }));
}
