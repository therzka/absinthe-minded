import { expect, test } from 'vitest';
import { BACKDROPS, colorDistance, contrast, assignBackdrops } from '../src/ui/color';
import { drawnMl, liquidColor } from '../src/ui/liquids';
import { freshSeed } from './seed';

function setup() {
  const d = freshSeed();
  const byId = new Map(d.ingredients.map((i) => [i.id, i]));
  return { recipes: d.recipes, byId, backdrops: assignBackdrops(d.recipes, byId) };
}

test('text is readable on every background', () => {
  for (const { fill, ink } of BACKDROPS) expect(contrast(fill, ink), fill).toBeGreaterThanOrEqual(4.5);
});

test('every liquid you can see in the glass stands out from the background', () => {
  const { recipes, byId, backdrops } = setup();
  const blending = recipes.flatMap((r) => {
    const { fill } = backdrops.get(r.id)!;
    const pours = r.ingredients.map((l) => ({ id: l.ingredientId, ml: drawnMl(l.amount, l.unit) }));
    const total = pours.reduce((sum, p) => sum + p.ml, 0);
    return pours
      .filter((p) => p.ml / total >= 0.05 && colorDistance(fill, liquidColor(byId.get(p.id))) < 0.18)
      .map((p) => `${r.id}: ${p.id} on ${fill}`);
  });
  expect(blending).toEqual([]);
});

test('a drink always gets the same background', () => {
  expect(setup().backdrops).toEqual(setup().backdrops);
});

test('the backgrounds are varied, with none taking over', () => {
  const { recipes, backdrops } = setup();
  const uses = new Map<string, number>();
  for (const r of recipes) {
    const { fill } = backdrops.get(r.id)!;
    uses.set(fill, (uses.get(fill) ?? 0) + 1);
  }
  expect(uses.size).toBeGreaterThanOrEqual(8);
  expect(Math.max(...uses.values())).toBeLessThan(recipes.length / 5);
});

test('a brown drink does not get a yellow or orange background, which still reads as one color', () => {
  const { backdrops } = setup();
  for (const id of ['montenegro-manhattan', 'chocolate-manhattan', 'manhattan', 'rum-old-fashioned']) {
    expect(['#f0b637', '#ef7f52', '#c22f2a'], id).not.toContain(backdrops.get(id)!.fill);
  }
});
