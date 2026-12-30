import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { openBarStore, type LocalStore } from '../src/data';
import { freshSeed, rawSeed } from './seed';

let store: LocalStore;
let name: string;
let n = 0;

beforeEach(async () => {
  name = `test-${n++}`;
  store = openBarStore(name);
  await store.seedIfNeeded(rawSeed);
});
afterEach(() => store.close());

function reload() {
  store.close();
  store = openBarStore(name);
}

test('first launch stores the seed exactly, in its original order', async () => {
  expect(await store.readAll()).toEqual(freshSeed());
});

test('two launches at once seed only once', async () => {
  const other = openBarStore('race');
  await Promise.all([other.seedIfNeeded(rawSeed), other.seedIfNeeded(rawSeed)]);
  expect((await other.readAll()).recipes).toHaveLength(78);
  other.close();
});

test('an edit survives a reload and is not overwritten by the seed', async () => {
  await store.updateBottle('midori', { status: 'finished' });
  reload();
  await store.seedIfNeeded(rawSeed);
  const { bottles } = await store.readAll();
  expect(bottles.find((b) => b.id === 'midori')?.status).toBe('finished');
});

test('an edit to a bottle that does not exist fails loudly', async () => {
  await expect(store.updateBottle('nope', { status: 'finished' })).rejects.toThrow('nope');
});

test('export, reset, then import gives back identical data', async () => {
  await store.updateBottle('midori', { fillPercent: 20, fillSource: 'measured', photo: 'data:image/png;base64,AAAA' });
  const withExtras = {
    ...(await store.readAll()),
    recipeUserData: [{ recipeId: 'negroni', favorite: true, rating: 5, personalNotes: 'Extra peel' }],
    makeLog: [{ id: 'log-1', recipeId: 'negroni', madeAt: '2026-12-24T20:00:00.000Z', servings: 2, notes: '' }],
  };
  await store.replaceAll(withExtras);

  const exported = JSON.stringify(await store.readAll());
  await store.resetToSeed(rawSeed);
  expect(await store.readAll()).toEqual(freshSeed());

  await store.replaceAll(JSON.parse(exported));
  expect(JSON.stringify(await store.readAll())).toBe(exported);
  expect(await store.readAll()).toEqual(withExtras);
});

test('a failed import changes nothing', async () => {
  const before = await store.readAll();
  const bad = freshSeed();
  bad.bottles[0]!.ingredientId = 'nope';
  await expect(store.replaceAll(bad)).rejects.toThrow('nope');
  expect(await store.readAll()).toEqual(before);
});

test('a pantry answer is saved and survives a reload', async () => {
  await store.setPantryStatus('lime-juice', 'have');
  reload();
  const { pantry } = await store.readAll();
  expect(pantry.find((p) => p.ingredientId === 'lime-juice')).toMatchObject({ status: 'have', onShoppingList: true });
});

test('a favorite is saved without losing the rating or notes', async () => {
  await store.setFavorite('daiquiri', true);
  await store.replaceAll({
    ...(await store.readAll()),
    recipeUserData: [{ recipeId: 'negroni', favorite: false, rating: 5, personalNotes: 'Extra peel' }],
  });
  await store.setFavorite('negroni', true);
  await store.setFavorite('daiquiri', true);
  await store.setFavorite('daiquiri', false);
  reload();
  expect((await store.readAll()).recipeUserData).toEqual([
    { recipeId: 'negroni', favorite: true, rating: 5, personalNotes: 'Extra peel' },
    { recipeId: 'daiquiri', favorite: false, rating: null, personalNotes: '' },
  ]);
  await expect(store.setFavorite('nope', true)).rejects.toThrow('nope');
});

test('drinks added later reach a bar that is already set up, without touching its stock', async () => {
  const seed = freshSeed();
  const recipe = {
    ...seed.recipes[0]!, id: 'new-drink', name: 'New Drink',
    ingredients: [{ ...seed.recipes[0]!.ingredients[1]!, ingredientId: 'new-syrup' }],
  };
  const additions = {
    ingredients: [{ ...seed.ingredients[0]!, id: 'new-syrup', name: 'New syrup', category: 'syrup' as const }],
    pantry: [{ ingredientId: 'new-syrup', status: 'unknown' as const, onShoppingList: true, notes: null }],
    recipes: [recipe],
  };
  await store.deleteBottle('campari-1');
  await store.addDrinks(additions);
  await store.setPantryStatus('new-syrup', 'have');
  await store.addDrinks({ ...additions, recipes: [{ ...recipe, name: 'Better Name' }] });
  const all = await store.readAll();
  expect(all.recipes.filter((r) => r.id === 'new-drink')).toMatchObject([{ name: 'Better Name', ingredients: [{ preferredBottleIds: [] }] }]);
  expect(all.pantry.filter((p) => p.ingredientId === 'new-syrup')).toMatchObject([{ status: 'have' }]);
  await expect(store.replaceAll(all)).resolves.toBeUndefined();
});

test('a pantry answer for an item that does not exist fails loudly', async () => {
  await expect(store.setPantryStatus('nope', 'have')).rejects.toThrow('nope');
});

const aperol = {
  name: 'Aperol', brand: null, ingredientId: 'aperol', sizeMl: null, abv: null, fillPercent: null,
  fillSource: 'unknown' as const, status: 'in-stock' as const, useFirst: false, useInMixing: true,
  identification: 'owner' as const, needsReview: false, reviewQuestion: null, notes: null, photo: null, addedOn: '2026-12-25',
};

test('a new bottle can bring its own new ingredient', async () => {
  await store.addBottle({ id: 'aperol-bottle', ...aperol }, {
    id: 'aperol', name: 'Aperol', category: 'liqueur', parentId: null, contains: [], mayContain: [], aliases: [], note: null,
  });
  const all = await store.readAll();
  expect(all.bottles.at(-1)?.name).toBe('Aperol');
  expect(all.ingredients.at(-1)?.id).toBe('aperol');
  await expect(store.replaceAll(all)).resolves.toBeUndefined();
});

test('a bottle pointing at an unknown ingredient is not saved', async () => {
  await expect(store.addBottle({ id: 'x', ...aperol })).rejects.toThrow('aperol');
  expect((await store.readAll()).bottles).toHaveLength(38);
});

test('deleting a bottle also removes it from recipes, so an export can still be imported', async () => {
  await store.deleteBottle('campari-1');
  const all = await store.readAll();
  expect(all.bottles.some((b) => b.id === 'campari-1')).toBe(false);
  expect(JSON.stringify(all.recipes)).not.toContain('campari-1');
  await expect(store.replaceAll(all)).resolves.toBeUndefined();
});

test('deleting a recipe also removes it from collections, swaps and favorites, but keeps the log', async () => {
  await store.replaceAll({
    ...freshSeed(),
    recipeUserData: [{ recipeId: 'daiquiri', favorite: true, rating: null, personalNotes: '' }],
    makeLog: [{ id: 'log-1', recipeId: 'daiquiri', madeAt: '2026-12-24T20:00:00.000Z', servings: 1, notes: '' }],
  });
  await store.deleteRecipes(['daiquiri']);
  const all = await store.readAll();
  expect(all.recipes).toHaveLength(77);
  expect(JSON.stringify([all.collections, all.substitutions, all.recipeUserData])).not.toContain('daiquiri');
  expect(all.makeLog).toHaveLength(1);
  await expect(store.replaceAll(all)).resolves.toBeUndefined();
});

test('deleting a recipe that is already gone changes nothing', async () => {
  await store.deleteRecipes(['not-here']);
  expect(await store.readAll()).toEqual(freshSeed());
});
