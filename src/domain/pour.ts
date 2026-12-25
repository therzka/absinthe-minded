import type { LineMatch, RecipeMatch } from './matching';
import { scaleRecipe } from './scaling';
import type { Bottle, Recipe, RecipeIngredient } from './schema';

export interface PourLine extends RecipeIngredient {
  match: LineMatch;
  /** The bottle to reach for. Null for pantry items and missing ingredients. */
  bottle: Bottle | null;
}

function chooseBottle(line: RecipeIngredient, match: LineMatch): Bottle | null {
  // match.bottles holds only bottles that are in stock, used for mixing, and right for this line.
  for (const id of line.preferredBottleIds) {
    const preferred = match.bottles.find((b) => b.id === id);
    if (preferred) return preferred;
  }
  return match.bottles.find((b) => !b.needsReview) ?? match.bottles[0] ?? null;
}

/** What to pour for a number of drinks: scaled amounts, adjusted for swaps, with a named bottle. */
export function planPour(recipe: Recipe, match: RecipeMatch, servings: number): PourLine[] {
  return scaleRecipe(recipe, servings).map((line, index) => {
    const lineMatch = match.lines[index]!;
    return {
      ...line,
      amount: line.amount * (lineMatch.substitution?.ratio ?? 1),
      match: lineMatch,
      bottle: chooseBottle(line, lineMatch),
    };
  });
}
