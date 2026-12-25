import { bottleSchema, ingredientSchema, pantryItemSchema, parseBarFile, type BarFile, type Bottle, type Id } from '../domain/schema';
import type { BarStore } from '.';

/**
 * The store for the claude.ai artifact, where stock has to follow Tali from phone to bar screen.
 * The recipes and starting stock ship with the page. The artifact's database holds only what was changed since,
 * one document per bottle, pantry answer, new ingredient or favorite, so two devices never overwrite each other's changes.
 */

/** The parts of the artifact database this file uses. See the `db` capability of claude.ai artifacts. */
interface Snapshot {
  docs: { id: string; data(): Record<string, unknown> | undefined }[];
  metadata: { fromCache: boolean };
}
export interface ArtifactDb {
  doc(path: string): { set(data: object): Promise<void>; delete(): Promise<void> };
  collection(path: string): { onSnapshot(next: (snap: Snapshot) => void, error: (e: { code: string }) => void): () => void };
}

const COLLECTIONS = ['ingredients', 'bottles', 'pantry', 'favorites'] as const;
type CollectionName = (typeof COLLECTIONS)[number];
/** By id, for each collection. Null until the database has answered for it. */
type Changes = Record<CollectionName, Map<Id, unknown> | null>;

const LOAD_MS = 10_000;
const DELETED = { deleted: true };
const isDeleted = (change: unknown) => (change as { deleted?: unknown } | undefined)?.deleted === true;

/** The starting data with every saved change on top. A change that no longer makes sense is skipped. */
export function applyChanges(seed: BarFile, changes: Changes): BarFile {
  const ingredients = [...seed.ingredients];
  const known = new Set(ingredients.map((i) => i.id));
  for (const change of changes.ingredients?.values() ?? []) {
    const { data } = ingredientSchema.safeParse(change);
    if (!data || known.has(data.id)) continue;
    known.add(data.id);
    ingredients.push(data);
  }

  const bottles = new Map(seed.bottles.map((b) => [b.id, b]));
  for (const [id, change] of changes.bottles ?? []) {
    if (isDeleted(change)) bottles.delete(id);
    const { data } = bottleSchema.safeParse(change);
    if (data && data.id === id && known.has(data.ingredientId)) bottles.set(id, data);
  }

  return {
    ...seed,
    ingredients,
    bottles: [...bottles.values()],
    pantry: seed.pantry.map((item) => {
      const change = changes.pantry?.get(item.ingredientId);
      return pantryItemSchema.safeParse({ ...item, ...(change as object | undefined) }).data ?? item;
    }),
    recipeUserData: seed.recipes
      .filter((r) => changes.favorites?.has(r.id))
      .map((r) => ({ recipeId: r.id, favorite: true, rating: null, personalNotes: '' })),
    recipes: seed.recipes.map((recipe) => ({
      ...recipe,
      ingredients: recipe.ingredients.map((line) => ({
        ...line,
        preferredBottleIds: line.preferredBottleIds.filter((id) => bottles.has(id)),
      })),
    })),
  };
}

export function openSharedStore(input: unknown, removedRecipes: Id[], connect: () => Promise<ArtifactDb | null>, loadMs = LOAD_MS): BarStore {
  const parsed = parseBarFile(input);
  if (!parsed.ok) throw new Error(`This file cannot be used:\n${parsed.errors.join('\n')}`);
  const seed: BarFile = { ...parsed.data, recipes: parsed.data.recipes.filter((r) => !removedRecipes.includes(r.id)) };

  const changes: Changes = { ingredients: null, bottles: null, pantry: null, favorites: null };
  const confirmed = new Set<CollectionName>();
  const connection = connect();
  let lastWrite: Promise<unknown> = Promise.resolve();

  /** One at a time, and never before the saved stock has arrived, so an edit cannot be based on old data. */
  function write(change: (db: ArtifactDb, current: BarFile) => Promise<void>): Promise<void> {
    const run = async () => {
      const db = await connection;
      if (!db || confirmed.size < COLLECTIONS.length) throw new Error('Your saved stock has not loaded yet');
      await change(db, applyChanges(seed, changes));
    };
    const result = lastWrite.then(run, run);
    lastWrite = result;
    return result;
  }

  const saveBottle = (db: ArtifactDb, bottle: Bottle) => db.doc(`bottles/${bottle.id}`).set(bottle);

  return {
    watch(next, error) {
      let stopped = false;
      const stops: (() => void)[] = [];
      const fail = () => { if (!stopped) error(new Error('Your saved stock could not be loaded.')); };
      const timer = setTimeout(fail, loadMs);

      connection.then((db) => {
        if (stopped) return;
        if (!db) { fail(); return; }
        for (const name of COLLECTIONS) {
          stops.push(db.collection(name).onSnapshot((snap) => {
            changes[name] = new Map(snap.docs.map((d) => [d.id, d.data()]));
            if (!snap.metadata.fromCache) confirmed.add(name);
            // Starting stock is never shown as if it were the current stock.
            if (COLLECTIONS.some((c) => !changes[c])) return;
            clearTimeout(timer);
            next(applyChanges(seed, changes));
          }, fail));
        }
      }, fail);

      return () => {
        stopped = true;
        clearTimeout(timer);
        for (const stop of stops) stop();
      };
    },

    updateBottle: (id, edits, newIngredient) => write(async (db, { bottles }) => {
      const bottle = bottles.find((b) => b.id === id);
      if (!bottle) throw new Error(`There is no bottle with id "${id}"`);
      if (newIngredient) await db.doc(`ingredients/${newIngredient.id}`).set(newIngredient);
      await saveBottle(db, { ...bottle, ...edits });
    }),

    addBottle: (bottle, newIngredient) => write(async (db, { ingredients }) => {
      if (newIngredient) await db.doc(`ingredients/${newIngredient.id}`).set(newIngredient);
      else if (!ingredients.some((i) => i.id === bottle.ingredientId)) {
        throw new Error(`There is no ingredient with id "${bottle.ingredientId}"`);
      }
      await saveBottle(db, bottle);
    }),

    deleteBottle: (id) => write((db) => {
      const doc = db.doc(`bottles/${id}`);
      // A bottle that ships with the page would come back if its document were simply gone.
      return seed.bottles.some((b) => b.id === id) ? doc.set(DELETED) : doc.delete();
    }),

    setPantryStatus: (ingredientId, status) => write(async (db, { pantry }) => {
      if (!pantry.some((p) => p.ingredientId === ingredientId)) throw new Error(`There is no pantry item for "${ingredientId}"`);
      await db.doc(`pantry/${ingredientId}`).set({ status });
    }),

    setFavorite: (recipeId, favorite) => write(async (db) => {
      if (!seed.recipes.some((r) => r.id === recipeId)) throw new Error(`There is no recipe with id "${recipeId}"`);
      const doc = db.doc(`favorites/${recipeId}`);
      await (favorite ? doc.set({ favorite }) : doc.delete());
    }),
  };
}
