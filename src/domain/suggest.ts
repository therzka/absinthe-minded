import { baseSpiritsOf } from './filters';
import type { RecipeMatch } from './matching';
import type { Id, Ingredient, Recipe } from './schema';

/** A small, stable hash (FNV-1a), so a day always shuffles the same way. */
function hash(text: string): number {
  let value = 2166136261;
  for (const char of text) value = Math.imul(value ^ char.codePointAt(0)!, 16777619) >>> 0;
  return value;
}

/** Certain drinks first, then ones that rely on an unconfirmed bottle, then untested recipes. */
function rank(recipe: Recipe, match: RecipeMatch): number {
  if (recipe.testStatus === 'untested') return 2;
  return match.lines.some((l) => l.unconfirmed) ? 1 : 0;
}

/** Every recipe given, in the order to suggest them on `day`. Neighbors have different base spirits where possible. */
export function suggestionOrder(
  recipes: Recipe[],
  ingredients: Ingredient[],
  matches: Map<Id, RecipeMatch>,
  day: string,
): Recipe[] {
  const waiting = recipes
    .map((recipe) => ({
      recipe,
      rank: rank(recipe, matches.get(recipe.id)!),
      spirits: baseSpiritsOf(recipe, ingredients),
      shuffle: hash(day + recipe.id),
    }))
    .sort((a, b) => a.rank - b.rank || a.shuffle - b.shuffle);

  const order: Recipe[] = [];
  let previous: Id[] = [];
  while (waiting.length > 0) {
    const best = waiting[0]!.rank;
    const different = waiting.findIndex((w) => w.rank === best && !w.spirits.some((s) => previous.includes(s)));
    const [next] = waiting.splice(Math.max(different, 0), 1);
    order.push(next!.recipe);
    previous = next!.spirits;
  }
  return order;
}
