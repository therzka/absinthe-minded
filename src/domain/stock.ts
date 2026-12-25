import type { BarFile, Id, Ingredient, PantryItem } from './schema';
import { normalize, searchWords } from './text';

/** A bottle or a pantry item, described the same way so both can be marked out of stock in one place. */
export interface StockItem {
  kind: 'bottle' | 'pantry';
  /** A bottle id, or the ingredient id of a pantry item. */
  id: Id;
  name: string;
  /** What a bottle is, such as "Bourbon". Null when that would only repeat the name. */
  type: string | null;
  category: Ingredient['category'];
  status: PantryItem['status'];
  unconfirmed: boolean;
  searchText: string;
}

export function stockItems({ bottles, pantry, ingredients }: Pick<BarFile, 'bottles' | 'pantry' | 'ingredients'>): StockItem[] {
  const byId = new Map(ingredients.map((i) => [i.id, i]));
  const text = (id: Id, ...more: (string | null)[]) => {
    const ingredient = byId.get(id);
    return normalize([ingredient?.name, ...(ingredient?.aliases ?? []), ...more].filter(Boolean).join(' '));
  };

  const items: StockItem[] = [
    ...bottles.map((b) => {
      const type = byId.get(b.ingredientId)?.name ?? null;
      return {
        kind: 'bottle' as const,
        id: b.id,
        name: b.name,
        type: type && !normalize(b.name).includes(normalize(type)) ? type : null,
        category: byId.get(b.ingredientId)?.category ?? 'pantry' as const,
        status: b.status === 'in-stock' ? 'have' as const : 'out' as const,
        unconfirmed: b.needsReview,
        searchText: text(b.ingredientId, b.name, b.brand),
      };
    }),
    ...pantry.map((p) => ({
      kind: 'pantry' as const,
      id: p.ingredientId,
      name: byId.get(p.ingredientId)?.name ?? p.ingredientId,
      type: null,
      category: byId.get(p.ingredientId)?.category ?? 'pantry' as const,
      status: p.status,
      unconfirmed: false,
      searchText: text(p.ingredientId),
    })),
  ];
  return items.sort((a, b) => a.name.localeCompare(b.name));
}

export function searchStock(items: StockItem[], query: string): StockItem[] {
  const words = searchWords(query);
  return items.filter((item) => words.every((word) => item.searchText.includes(word)));
}

/** A readable id from a name, with a number added when it is taken. */
export function newId(name: string, taken: Iterable<Id>): Id {
  const used = new Set(taken);
  const base = normalize(name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';
  let id = base;
  for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
  return id;
}
