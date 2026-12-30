import type { BarFile, Bottle, Id, Recipe, RecipeIngredient, Substitution } from './schema';

/** Best to worst. A recipe is only as good as its worst line. */
export const MATCH_ORDER = ['ready', 'swap', 'check', 'missing'] as const;
export type MatchStatus = (typeof MATCH_ORDER)[number];

export type MatchInput = Pick<BarFile, 'ingredients' | 'bottles' | 'pantry' | 'substitutions'>;

export interface LineMatch {
  ingredientId: Id;
  status: MatchStatus;
  /** What would be poured, or needs checking. Null when missing. */
  usingIngredientId: Id | null;
  /** Set only for a swap. */
  substitution: Substitution | null;
  /** Bottles on hand that satisfy the line. Empty for pantry items. */
  bottles: Bottle[];
  /** True when every bottle that satisfies the line still needs review. */
  unconfirmed: boolean;
}

export interface RecipeMatch {
  status: MatchStatus;
  lines: LineMatch[];
  missingCount: number;
}

interface Stock {
  /** Every ingredient on hand, with the bottles that provide it. */
  onHand: Map<Id, Bottle[]>;
  pantryHave: Set<Id>;
  pantryUnknown: Set<Id>;
  substitutions: Substitution[];
}

function takeStock({ ingredients, bottles, pantry, substitutions }: MatchInput): Stock {
  const parentOf = new Map(ingredients.map((i) => [i.id, i.parentId]));
  const onHand = new Map<Id, Bottle[]>();

  for (const bottle of bottles) {
    if (bottle.status !== 'in-stock' || !bottle.useInMixing) continue;
    // Walk up only: silver tequila is a tequila, but a tequila is not a silver tequila.
    const visited = new Set<Id>();
    let current: Id | null = bottle.ingredientId;
    while (current && !visited.has(current)) {
      visited.add(current);
      onHand.set(current, [...(onHand.get(current) ?? []), bottle]);
      current = parentOf.get(current) ?? null;
    }
  }

  const pantryHave = new Set<Id>();
  const pantryUnknown = new Set<Id>();
  for (const item of pantry) {
    if (item.status === 'unknown') pantryUnknown.add(item.ingredientId);
    if (item.status === 'have') {
      pantryHave.add(item.ingredientId);
      if (!onHand.has(item.ingredientId)) onHand.set(item.ingredientId, []);
    }
  }
  return { onHand, pantryHave, pantryUnknown, substitutions };
}

function pour(stock: Stock, ids: Id[]): Pick<LineMatch, 'bottles' | 'unconfirmed'> {
  const bottles = [...new Set(ids.flatMap((id) => stock.onHand.get(id) ?? []))];
  const fromPantry = ids.some((id) => stock.pantryHave.has(id));
  return { bottles, unconfirmed: !fromPantry && bottles.length > 0 && bottles.every((b) => b.needsReview) };
}

function matchLine(line: RecipeIngredient, recipeId: Id, stock: Stock): LineMatch {
  const accepted = [line.ingredientId, ...line.alternativeIngredientIds];
  const base = { ingredientId: line.ingredientId, substitution: null };

  const ready = accepted.find((id) => stock.onHand.has(id));
  if (ready) return { ...base, status: 'ready', usingIngredientId: ready, ...pour(stock, accepted) };

  const swap = stock.substitutions.find((s) =>
    accepted.includes(s.ingredientId)
    && (s.recipeIds === null || s.recipeIds.includes(recipeId))
    && stock.onHand.has(s.substituteId));
  if (swap) {
    return {
      ...base,
      status: 'swap',
      usingIngredientId: swap.substituteId,
      substitution: swap,
      ...pour(stock, [swap.substituteId]),
    };
  }

  const check = accepted.find((id) => stock.pantryUnknown.has(id));
  return {
    ...base,
    status: check ? 'check' : 'missing',
    usingIngredientId: check ?? null,
    bottles: [],
    unconfirmed: false,
  };
}

function matchWithStock(recipe: Recipe, stock: Stock): RecipeMatch {
  const lines = recipe.ingredients.map((line) => matchLine(line, recipe.id, stock));
  const worst = Math.max(0, ...lines.map((l) => MATCH_ORDER.indexOf(l.status)));
  return {
    status: MATCH_ORDER[worst]!,
    lines,
    missingCount: lines.filter((l) => l.status === 'missing').length,
  };
}

export function matchRecipe(recipe: Recipe, input: MatchInput): RecipeMatch {
  return matchWithStock(recipe, takeStock(input));
}

/** Matches every recipe, taking stock of the bar once. */
export function matchAll(data: MatchInput & Pick<BarFile, 'recipes'>): Map<Id, RecipeMatch> {
  const stock = takeStock(data);
  return new Map(data.recipes.map((r) => [r.id, matchWithStock(r, stock)]));
}

/** The "use first" filter: does the recipe prefer an in-stock bottle I want gone? */
export function usesUseFirstBottle(recipe: Recipe, bottles: Bottle[]): boolean {
  const useFirst = new Set(bottles.filter((b) => b.useFirst && b.status === 'in-stock').map((b) => b.id));
  return recipe.ingredients.some((line) => line.preferredBottleIds.some((id) => useFirst.has(id)));
}
