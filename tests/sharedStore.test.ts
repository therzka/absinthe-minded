import { expect, test, vi } from 'vitest';
import { openSharedStore, type ArtifactDb } from '../src/data/sharedStore';
import type { BarFile } from '../src/domain/schema';
import { find, freshSeed, rawSeed } from './seed';

/** An in-memory stand-in for the artifact database, shared by every store opened on it. */
function fakeDb(fromCache = false) {
  const docs = new Map<string, Record<string, unknown>>();
  const listeners = new Set<() => void>();
  const changed = () => { for (const l of listeners) l(); };
  const db: ArtifactDb = {
    doc: (path) => ({
      async set(data) { docs.set(path, structuredClone(data) as Record<string, unknown>); changed(); },
      async delete() { docs.delete(path); changed(); },
    }),
    collection: (name) => ({
      onSnapshot(next) {
        const send = () => next({
          docs: [...docs].filter(([p]) => p.startsWith(`${name}/`)).map(([p, d]) => ({ id: p.split('/')[1]!, data: () => d })),
          metadata: { fromCache },
        });
        listeners.add(send);
        send();
        return () => { listeners.delete(send); };
      },
    }),
  };
  return { db, docs };
}

async function open(db: ArtifactDb | null, removed: string[] = []) {
  const store = openSharedStore(rawSeed, removed, async () => db, 20);
  let data: BarFile | undefined;
  const error = vi.fn();
  store.watch((d) => { data = d; }, error);
  await new Promise((r) => setTimeout(r));
  return { store, error, read: () => data! };
}

const aperol = {
  id: 'aperol-bottle', name: 'Aperol', brand: null, ingredientId: 'aperol', sizeMl: null, abv: null, fillPercent: null,
  fillSource: 'unknown' as const, status: 'in-stock' as const, useFirst: false, useInMixing: true,
  identification: 'owner' as const, needsReview: false, reviewQuestion: null, notes: null, photo: null, addedOn: '2026-12-25',
};
const aperolIngredient = {
  id: 'aperol', name: 'Aperol', category: 'liqueur' as const, parentId: null, contains: [], mayContain: [], aliases: [], note: null,
};

test('an empty database shows the starting stock and writes nothing', async () => {
  const { db, docs } = fakeDb();
  const { read } = await open(db);
  expect(read()).toEqual(freshSeed());
  expect(docs.size).toBe(0);
});

test('removed recipes stay out', async () => {
  const { read } = await open(fakeDb().db, ['b-52']);
  expect(read().recipes.some((r) => r.id === 'b-52')).toBe(false);
});

test('a change on one device shows up on another', async () => {
  const { db } = fakeDb();
  const phone = await open(db);
  const bar = await open(db);
  await phone.store.updateBottle('midori', { status: 'finished' });
  await phone.store.setPantryStatus('lime-juice', 'have');
  expect(find(bar.read().bottles, 'midori').status).toBe('finished');
  expect(bar.read().pantry.find((p) => p.ingredientId === 'lime-juice')).toMatchObject({ status: 'have', onShoppingList: true });
});

test('two quick edits to one bottle both stick', async () => {
  const { store, read } = await open(fakeDb().db);
  await Promise.all([store.updateBottle('midori', { status: 'finished' }), store.updateBottle('midori', { name: 'Midori 2' })]);
  expect(find(read().bottles, 'midori')).toMatchObject({ status: 'finished', name: 'Midori 2' });
});

test('a new bottle can bring its own ingredient, and deleting it leaves no trace of the bottle', async () => {
  const { db, docs } = fakeDb();
  const { store, read } = await open(db);
  await store.addBottle(aperol, aperolIngredient);
  expect(find(read().bottles, 'aperol-bottle').name).toBe('Aperol');
  expect(find(read().ingredients, 'aperol').name).toBe('Aperol');
  await store.deleteBottle('aperol-bottle');
  expect(docs.has('bottles/aperol-bottle')).toBe(false);
});

test('a deleted starting bottle stays deleted after reopening, also in recipes', async () => {
  const { db } = fakeDb();
  await (await open(db)).store.deleteBottle('campari-1');
  const { read } = await open(db);
  expect(JSON.stringify([read().bottles, read().recipes])).not.toContain('campari-1');
});

test('a favorite shows up on another device, and can be taken back', async () => {
  const { db } = fakeDb();
  const phone = await open(db);
  const bar = await open(db);
  await phone.store.setFavorite('negroni', true);
  expect(bar.read().recipeUserData).toMatchObject([{ recipeId: 'negroni', favorite: true }]);
  await bar.store.setFavorite('negroni', false);
  expect(phone.read().recipeUserData).toEqual([]);
});

test('unknown items fail loudly', async () => {
  const { store } = await open(fakeDb().db);
  await expect(store.updateBottle('nope', {})).rejects.toThrow('nope');
  await expect(store.setPantryStatus('nope', 'have')).rejects.toThrow('nope');
  await expect(store.setFavorite('nope', true)).rejects.toThrow('nope');
  await expect(store.addBottle(aperol)).rejects.toThrow('aperol');
});

test('a damaged document is skipped', async () => {
  const { db, docs } = fakeDb();
  docs.set('bottles/midori', { status: 'finished' });
  docs.set('pantry/lime-juice', { status: 'perhaps' });
  expect((await open(db)).read()).toEqual(freshSeed());
});

test('nothing is saved over stock the database has not confirmed', async () => {
  const { store } = await open(fakeDb(true).db);
  await expect(store.updateBottle('midori', { status: 'finished' })).rejects.toThrow('not loaded');
});

test('no database is an error, not the starting stock', async () => {
  const { read, error } = await open(null);
  expect(read()).toBeUndefined();
  expect(error).toHaveBeenCalledOnce();
});
