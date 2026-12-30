import { expect, test } from 'vitest';
import added from '../added-drinks.json';
import original from '../bar-data.json';
import { withAdditions, type Additions } from '../src/domain/additions';
import { flavorsOf } from '../src/domain/flavors';
import { matchAll } from '../src/domain/matching';
import { parseBarFile } from '../src/domain/schema';
import { assignBackdrops, colorDistance } from '../src/ui/color';
import { drawnMl, hasOwnColor, liquidColor } from '../src/ui/liquids';

/** Checks on the bar that ships with the app, and on added-drinks.json, so a new drink that would look or work wrong is caught before it is shown. */
const { recipes, ingredients } = added as Additions;
const parsed = parseBarFile(withAdditions(original, added));
const all = () => { if (!parsed.ok) throw new Error(parsed.errors.join('\n')); return parsed.data; };

test('the bar is valid, and the additions fit it', () => expect(parsed).toMatchObject({ ok: true }));

test('every new ingredient is used by a new drink', () => {
  const used = new Set(recipes.flatMap((r) => r.ingredients.flatMap((l) => [l.ingredientId, ...l.alternativeIngredientIds])));
  const parents = new Set(ingredients.map((i) => i.parentId));
  expect(ingredients.filter((i) => !used.has(i.id) && !parents.has(i.id)).map((i) => i.id)).toEqual([]);
});

test('every new drink says where it comes from, unless it is an original', () => {
  expect(recipes.filter((r) => r.origin !== 'user' && !r.sourceUrl).map((r) => r.id)).toEqual([]);
});

test('every new drink has a flavor', () => {
  expect(recipes.filter((r) => flavorsOf(r, all().ingredients).length === 0).map((r) => r.id)).toEqual([]);
});

test('every new drink can be matched against the bar', () => {
  const matches = matchAll(all());
  for (const r of recipes) expect(matches.get(r.id), r.id).toBeDefined();
});

test('every new liquid has its own color', () => {
  const poured = new Set(recipes.flatMap((r) => r.ingredients.filter((l) => drawnMl(l.amount, l.unit) > 0).map((l) => l.ingredientId)));
  expect(ingredients.filter((i) => poured.has(i.id) && !hasOwnColor(i.id)).map((i) => i.id)).toEqual([]);
});

test('every liquid in a new drink stands out from the background', () => {
  const data = all();
  const byId = new Map(data.ingredients.map((i) => [i.id, i]));
  const backdrops = assignBackdrops(data.recipes, byId);
  const blending = recipes.flatMap((r) => {
    const { fill } = backdrops.get(r.id)!;
    const total = r.ingredients.reduce((sum, l) => sum + drawnMl(l.amount, l.unit), 0);
    return r.ingredients
      .filter((l) => drawnMl(l.amount, l.unit) / total >= 0.05 && colorDistance(fill, liquidColor(byId.get(l.ingredientId))) < 0.18)
      .map((l) => `${r.id}: ${l.ingredientId}`);
  });
  expect(blending).toEqual([]);
});
