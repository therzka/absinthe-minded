import type { LineMatch, MatchStatus, RecipeMatch } from '../domain/matching';
import type { Ingredient } from '../domain/schema';

const PATHS: Record<MatchStatus, string> = {
  ready: 'M4 10.500 L8.500 15 L16 6',
  swap: 'M3 7 H16 M12.500 3.500 L16 7 L12.500 10.500 M17 13 H4 M7.500 9.500 L4 13 L7.500 16.500',
  check: 'M6.500 7.500 Q6.500 3.500 10 3.500 Q13.500 3.500 13.500 7 Q13.500 9.500 10 11 V12.500 M10 16.300 V16.500',
  missing: 'M5 5 L15 15 M15 5 L5 15',
};

export const STATUS_WORD: Record<MatchStatus, string> = {
  ready: 'Ready', swap: 'Swap', check: 'Check', missing: 'Missing',
};

export function StatusIcon({ status }: { status: MatchStatus }) {
  return (
    <svg className={`status-icon status-${status}`} viewBox="0 0 20 20" aria-hidden="true">
      <path d={PATHS[status]} />
    </svg>
  );
}

export type IngredientMap = Map<string, Ingredient>;
export const nameOf = (ingredients: IngredientMap, id: string | null) => (id && ingredients.get(id)?.name) || 'Unknown ingredient';

export function swapText(line: LineMatch, ingredients: IngredientMap): string {
  return `${nameOf(ingredients, line.usingIngredientId)} for ${nameOf(ingredients, line.ingredientId).toLowerCase()}`;
}

/** What stands between you and this drink. Null when nothing does. */
export function blockerText(match: RecipeMatch, ingredients: IngredientMap): string | null {
  if (match.status === 'ready') return null;
  const lines = match.lines.filter((l) => l.status === match.status);
  const items = lines.map((l) =>
    match.status === 'swap' ? swapText(l, ingredients) : nameOf(ingredients, l.usingIngredientId ?? l.ingredientId));
  return `${STATUS_WORD[match.status]}: ${[...new Set(items)].join(', ')}`;
}
