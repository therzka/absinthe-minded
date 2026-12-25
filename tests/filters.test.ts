import { describe, expect, test } from 'vitest';
import {
  baseSpiritOptions, baseSpiritsOf, filterRecipes, groupByMatch, NO_FILTERS, pantryQuestions, type RecipeFilters,
} from '../src/domain/filters';
import { matchAll } from '../src/domain/matching';
import type { BarFile } from '../src/domain/schema';
import { find, freshSeed } from './seed';

function ids(filters: Partial<RecipeFilters>, search = '', d: BarFile = freshSeed()): string[] {
  return filterRecipes(d, matchAll(d), { ...NO_FILTERS, ...filters }, search).map((r) => r.id);
}

describe('filters', () => {
  test('none set keeps everything', () => expect(ids({})).toHaveLength(84));
  test('no nuts drops contains and may contain', () => expect(ids({ noNuts: true })).toHaveLength(84 - 9));
  test('no dairy drops contains and may contain', () => expect(ids({ noDairy: true })).toHaveLength(84 - 10));

  test('no nuts looks at the swap on offer', () => {
    const d = freshSeed();
    find(d.ingredients, 'grand-marnier').contains = ['tree-nuts'];
    expect(ids({ noNuts: true }, '', d)).not.toContain('jasmine');
  });

  test('collection', () => {
    expect(ids({ collections: ['nye-2026-on-request'] }).sort()).toEqual(['daiquiri', 'manhattan', 'margarita', 'negroni']);
  });

  test('two methods mean either one', () => {
    expect(ids({ methods: ['drip', 'clarify'] }).sort()).toEqual(['absinthe-drip', 'clarified-mexican-chocolate-punch']);
  });

  test('different kinds of filter must all pass', () => {
    expect(ids({ methods: ['stir'], spirits: ['gin'] }).sort()).toEqual(['dry-martini', 'negroni']);
  });

  test('favorites', () => {
    const d = freshSeed();
    d.recipeUserData = [{ recipeId: 'negroni', favorite: true, rating: null, personalNotes: '' }];
    expect(ids({ favorites: true }, '', d)).toEqual(['negroni']);
  });
});

describe('base spirit', () => {
  const spirits = (id: string) => {
    const d = freshSeed();
    return baseSpiritsOf(find(d.recipes, id), d.ingredients);
  };
  test('groups types under their family', () => expect(spirits('mai-tai')).toEqual(['rum']));
  test('counts every spirit in the drink', () => expect(spirits('the-ball-drop')).toEqual(['tequila', 'mezcal-chili']));
  test('a drink with no spirit is "other"', () => expect(spirits('americano')).toEqual(['other']));
  test('only offers spirits some recipe uses, with other last', () => {
    const options = baseSpiritOptions(freshSeed());
    expect(options.map((o) => o.id)).not.toContain('grain-spirit');
    expect(options.at(-1)).toEqual({ id: 'other', name: 'Other' });
  });
});

describe('search', () => {
  test('finds by recipe name', () => expect(ids({}, 'negroni')).toContain('mezcal-negroni'));
  test('finds by ingredient alias', () => expect(ids({}, 'cointreau')).toContain('margarita'));
  test('finds by alternative ingredient', () => expect(ids({}, 'pineapple')).toContain('melon-ball'));
  test('ignores accents and case', () => expect(ids({}, 'ANEJO old')).toEqual(['anejo-old-fashioned']));
  test('ignores the style of apostrophe', () => expect(ids({}, "bee's")).toEqual(['bees-knees']));
  test('needs every word', () => expect(ids({}, 'gin campari lemon')).toEqual(['jasmine']));
});

test('groups by result, with the fewest missing first', () => {
  const d = freshSeed();
  for (const id of ['campari-1', 'campari-2', 'martini-rossi-rosso']) find(d.bottles, id).status = 'finished';
  const matches = matchAll(d);
  const { missing } = groupByMatch(d.recipes, matches);
  const missingCounts = missing.map((r) => matches.get(r.id)!.missingCount);
  expect(missingCounts).toEqual([...missingCounts].sort((a, b) => a - b));
  expect(new Set(missingCounts)).toEqual(new Set([1, 2]));
});

describe('pantry questions', () => {
  test('asks about unknown items, the ones holding up the most drinks first', () => {
    const d = freshSeed();
    const questions = pantryQuestions(d, matchAll(d));
    expect(questions[0]?.ingredientId).toBe('lime-juice');
    expect(questions.map((q) => q.recipeCount)).toEqual(questions.map((q) => q.recipeCount).sort((a, b) => b - a));
  });
  test('counts a drink once', () => {
    const d = freshSeed();
    const lime = pantryQuestions(d, matchAll(d)).find((q) => q.ingredientId === 'lime');
    expect(lime?.recipeCount).toBe(1);
  });
  test('stops asking once answered', () => {
    const d = freshSeed();
    d.pantry.find((p) => p.ingredientId === 'lime-juice')!.status = 'out';
    expect(pantryQuestions(d, matchAll(d)).map((q) => q.ingredientId)).not.toContain('lime-juice');
  });
});

test('drinks to check start with the fewest questions', () => {
  const d = freshSeed();
  const matches = matchAll(d);
  const open = groupByMatch(d.recipes, matches).check
    .map((r) => matches.get(r.id)!.lines.filter((l) => l.status === 'check').length);
  expect(open).toEqual([...open].sort((a, b) => a - b));
});
