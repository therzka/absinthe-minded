import { allergensFor, isFreeOf } from './allergens';
import { flavorsOf, type Flavor } from './flavors';
import type { MatchStatus, RecipeMatch } from './matching';
import type { BarFile, Id, Ingredient, Recipe } from './schema';
import { normalize, searchWords } from './text';

export interface RecipeFilters {
  favorites: boolean;
  noNuts: boolean;
  noDairy: boolean;
  /** A drink must have every flavor picked, so adding one narrows the list. */
  flavors: Flavor[];
  /** Within each list below, any one may match. Across different filters, all must match. */
  spirits: Id[];
  methods: Recipe['method'][];
  collections: Id[];
}

export const NO_FILTERS: RecipeFilters = {
  favorites: false, noNuts: false, noDairy: false, flavors: [], spirits: [], methods: [], collections: [],
};

export function countFilters(f: RecipeFilters): number {
  return [f.favorites, f.noNuts, f.noDairy].filter(Boolean).length
    + f.flavors.length + f.spirits.length + f.methods.length + f.collections.length;
}

const OTHER = 'other';

/** The spirit families in a recipe, such as "rum" for white, aged or black. */
export function baseSpiritsOf(recipe: Recipe, ingredients: Ingredient[]): Id[] {
  const byId = new Map(ingredients.map((i) => [i.id, i]));
  const families = new Set<Id>();
  for (const line of recipe.ingredients) {
    let current = byId.get(line.ingredientId);
    if (current?.category !== 'spirit') continue;
    const visited = new Set<Id>();
    while (current.parentId && !visited.has(current.id)) {
      visited.add(current.id);
      const parent = byId.get(current.parentId);
      if (!parent) break;
      current = parent;
    }
    families.add(current.id);
  }
  return families.size > 0 ? [...families] : [OTHER];
}

export function baseSpiritOptions(data: Pick<BarFile, 'recipes' | 'ingredients'>): { id: Id; name: string }[] {
  const used = new Set(data.recipes.flatMap((r) => baseSpiritsOf(r, data.ingredients)));
  const options = data.ingredients.filter((i) => used.has(i.id)).map(({ id, name }) => ({ id, name }));
  return used.has(OTHER) ? [...options, { id: OTHER, name: 'Other' }] : options;
}

export function filterRecipes(
  data: BarFile,
  matches: Map<Id, RecipeMatch>,
  filters: RecipeFilters,
  search = '',
): Recipe[] {
  const words = searchWords(search);
  const ingredientText = new Map(data.ingredients.map((i) => [i.id, normalize([i.name, ...i.aliases].join(' '))]));
  const favorites = new Set(data.recipeUserData.filter((u) => u.favorite).map((u) => u.recipeId));
  const collected = new Set(
    data.collections.filter((c) => filters.collections.includes(c.id)).flatMap((c) => c.recipeIds),
  );

  return data.recipes.filter((recipe) => {
    if (filters.favorites && !favorites.has(recipe.id)) return false;
    if (filters.collections.length > 0 && !collected.has(recipe.id)) return false;
    if (filters.methods.length > 0 && !filters.methods.includes(recipe.method)) return false;
    if (filters.spirits.length > 0
      && !baseSpiritsOf(recipe, data.ingredients).some((s) => filters.spirits.includes(s))) return false;
    const flavors = flavorsOf(recipe, data.ingredients);
    if (!filters.flavors.every((f) => flavors.includes(f))) return false;
    if (filters.noNuts || filters.noDairy) {
      const report = allergensFor(recipe, data.ingredients, matches.get(recipe.id));
      if (filters.noNuts && !isFreeOf('tree-nuts', report)) return false;
      if (filters.noDairy && !isFreeOf('dairy', report)) return false;
    }
    if (words.length === 0) return true;
    const text = [
      normalize(recipe.name),
      ...flavors,
      ...recipe.ingredients
        .flatMap((l) => [l.ingredientId, ...l.alternativeIngredientIds])
        .map((id) => ingredientText.get(id) ?? ''),
    ].join(' ');
    return words.every((word) => text.includes(word));
  });
}

export function groupByMatch(recipes: Recipe[], matches: Map<Id, RecipeMatch>): Record<MatchStatus, Recipe[]> {
  const groups: Record<MatchStatus, Recipe[]> = { ready: [], swap: [], check: [], missing: [] };
  for (const recipe of recipes) {
    const match = matches.get(recipe.id);
    if (match) groups[match.status].push(recipe);
  }
  // Closest to ready first.
  for (const status of ['check', 'missing'] as const) {
    const open = (r: Recipe) => matches.get(r.id)!.lines.filter((l) => l.status === status).length;
    groups[status].sort((a, b) => open(a) - open(b));
  }
  return groups;
}

export interface PantryQuestion {
  ingredientId: Id;
  /** How many of the drinks to check are waiting on this answer. */
  recipeCount: number;
}

/** Pantry items nobody has answered for yet, starting with the ones holding up the most drinks. */
export function pantryQuestions(
  { recipes, pantry }: Pick<BarFile, 'recipes' | 'pantry'>,
  matches: Map<Id, RecipeMatch>,
): PantryQuestion[] {
  const counts = new Map<Id, number>();
  for (const recipe of recipes) {
    const match = matches.get(recipe.id);
    if (match?.status !== 'check') continue;
    const waitingOn = match.lines.filter((l) => l.status === 'check').map((l) => l.usingIngredientId!);
    for (const id of new Set(waitingOn)) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return pantry
    .filter((p) => counts.has(p.ingredientId))
    .map((p) => ({ ingredientId: p.ingredientId, recipeCount: counts.get(p.ingredientId)! }))
    .sort((a, b) => b.recipeCount - a.recipeCount);
}
