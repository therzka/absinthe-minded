import type { BarFile } from './schema';

/** What added-drinks.json holds: drinks added since the original bar-data.json, and anything new they are made of. */
export type Additions = Pick<BarFile, 'ingredients' | 'pantry' | 'recipes'>;

/** The original file with the additions after it. Validate the result, since the two refer to each other. */
export function withAdditions(original: object, added: object): object {
  const [a, b] = [original, added] as Record<string, unknown[]>[];
  return {
    ...original,
    ingredients: [...a!.ingredients!, ...b!.ingredients!],
    pantry: [...a!.pantry!, ...b!.pantry!],
    recipes: [...a!.recipes!, ...b!.recipes!],
  };
}
