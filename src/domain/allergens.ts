import type { RecipeMatch } from './matching';
import type { Allergen, Ingredient, Recipe } from './schema';

export interface AllergenReport {
  contains: Allergen[];
  /** Never repeats an allergen already in `contains`. */
  mayContain: Allergen[];
}

/** Covers alternatives as well as the main ingredients, plus any swaps when a match is given. */
export function allergensFor(recipe: Recipe, ingredients: Ingredient[], match?: RecipeMatch): AllergenReport {
  const used = new Set(recipe.ingredients.flatMap((l) => [l.ingredientId, ...l.alternativeIngredientIds]));
  for (const line of match?.lines ?? []) {
    if (line.substitution) used.add(line.substitution.substituteId);
  }
  const poured = ingredients.filter((i) => used.has(i.id));
  const contains = new Set(poured.flatMap((i) => i.contains));
  const mayContain = new Set(poured.flatMap((i) => i.mayContain).filter((a) => !contains.has(a)));
  return { contains: [...contains], mayContain: [...mayContain] };
}

/** "May contain" counts as unsafe. */
export function isFreeOf(allergen: Allergen, report: AllergenReport): boolean {
  return !report.contains.includes(allergen) && !report.mayContain.includes(allergen);
}
