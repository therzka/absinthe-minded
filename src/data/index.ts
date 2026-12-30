import { Dexie, liveQuery, type Table } from 'dexie';
import type { Additions } from '../domain/additions';
import { parseBarFile, type BarFile, type Bottle, type Collection, type Id, type Ingredient, type PantryItem, type Recipe, type RecipeUserData, type Substitution } from '../domain/schema';

/** What the screens need from storage. This file keeps it in the browser. */
export interface BarStore {
  /** Calls `next` with everything, now and after each change. Returns a function that stops it. */
  watch(next: (data: BarFile) => void, error: (e: unknown) => void): () => void;
  updateBottle(id: Id, changes: Partial<Omit<Bottle, 'id'>>, newIngredient?: Ingredient): Promise<void>;
  addBottle(bottle: Bottle, newIngredient?: Ingredient): Promise<void>;
  deleteBottle(id: Id): Promise<void>;
  setPantryStatus(ingredientId: Id, status: PantryItem['status']): Promise<void>;
  setFavorite(recipeId: Id, favorite: boolean): Promise<void>;
}

const LISTS = [
  'ingredients', 'bottles', 'pantry', 'recipes', 'substitutions', 'collections', 'recipeUserData', 'makeLog',
] as const;
type ListName = (typeof LISTS)[number];
type Header = Omit<BarFile, ListName>;

interface HeaderRow {
  key: 'header';
  value: Header;
}

/** `seq` keeps rows in file order, which IndexedDB would otherwise lose by sorting on id. */
type Stored = { seq?: number };

class BarDatabase extends Dexie {
  header!: Table<HeaderRow, string>;

  constructor(name: string) {
    super(name);
    this.version(1).stores({
      header: 'key',
      ingredients: '++seq, &id',
      bottles: '++seq, &id',
      pantry: '++seq, &ingredientId',
      recipes: '++seq, &id',
      substitutions: '++seq',
      collections: '++seq, &id',
      recipeUserData: '++seq, &recipeId',
      makeLog: '++seq, &id',
    });
  }
}

function validate(input: unknown): BarFile {
  const result = parseBarFile(input);
  if (!result.ok) throw new Error(`This file cannot be used:\n${result.errors.join('\n')}`);
  return result.data;
}

export function openBarStore(name = 'absinthe-minded') {
  const db = new BarDatabase(name);
  const list = (table: ListName) => db.table<Stored, number>(table);

  async function write(data: BarFile): Promise<void> {
    const { schemaVersion, exportedAt, units } = data;
    for (const table of LISTS) {
      await list(table).clear();
      await list(table).bulkAdd(data[table] as Stored[]);
    }
    await db.header.put({ key: 'header', value: { schemaVersion, exportedAt, units } });
  }

  async function replaceAll(input: unknown): Promise<void> {
    const data = validate(input);
    await db.transaction('rw', db.tables, () => write(data));
  }

  /** Everything, in the same shape as the import file. */
  function readAll(): Promise<BarFile> {
    return db.transaction('r', db.tables, async () => {
      const header = await db.header.get('header');
      if (!header) throw new Error('The database has not been set up yet');
      const lists: Record<string, unknown[]> = {};
      for (const table of LISTS) {
        const rows = await list(table).orderBy(':id').toArray();
        lists[table] = rows.map(({ seq: _seq, ...row }) => row);
      }
      return { ...header.value, ...lists } as BarFile;
    });
  }

  return {
    readAll,

    watch(next: (data: BarFile) => void, error: (e: unknown) => void): () => void {
      const subscription = liveQuery(readAll).subscribe(next, error);
      return () => subscription.unsubscribe();
    },

    /** Loads the seed on first launch only. Checking and writing share a transaction, so it cannot run twice. */
    async seedIfNeeded(seed: unknown): Promise<void> {
      if (await db.header.get('header')) return;
      const data = validate(seed);
      await db.transaction('rw', db.tables, async () => {
        if (!(await db.header.get('header'))) await write(data);
      });
    },

    /** Brings in drinks added after the first launch. Recipes and ingredients are kept up to date, stock answers are left alone. */
    async addDrinks({ ingredients, pantry, recipes }: Additions): Promise<void> {
      await db.transaction('rw', db.tables, async () => {
        const upsert = async (table: ListName, row: { id: Id }) => {
          const updated = await list(table).where('id').equals(row.id).modify((_, ref) => { ref.value = { ...row, seq: ref.value.seq } as Stored; });
          if (updated === 0) await list(table).add({ ...row } as Stored);
        };
        const bottles = new Set((await db.table<Bottle>('bottles').toArray()).map((b) => b.id));
        for (const ingredient of ingredients) await upsert('ingredients', ingredient);
        for (const recipe of recipes) {
          await upsert('recipes', {
            ...recipe,
            ingredients: recipe.ingredients.map((l) => ({ ...l, preferredBottleIds: l.preferredBottleIds.filter((b) => bottles.has(b)) })),
          } as Recipe);
        }
        for (const item of pantry) {
          if ((await list('pantry').where('ingredientId').equals(item.ingredientId).count()) === 0) await list('pantry').add({ ...item } as Stored);
        }
      });
    },

    /** Validates first, then swaps everything in one transaction. A failure changes nothing. */
    replaceAll,

    /** Discards every edit and goes back to the original data. */
    resetToSeed: replaceAll,

    async updateBottle(id: Id, changes: Partial<Omit<Bottle, 'id'>>, newIngredient?: Ingredient): Promise<void> {
      await db.transaction('rw', db.tables, async () => {
        if (newIngredient) await list('ingredients').add(newIngredient as Stored);
        const updated = await db.table<Bottle>('bottles').where('id').equals(id).modify(changes);
        if (updated === 0) throw new Error(`There is no bottle with id "${id}"`);
      });
    },

    /** Adds a bottle, and first the ingredient it holds when that is new too. */
    async addBottle(bottle: Bottle, newIngredient?: Ingredient): Promise<void> {
      await db.transaction('rw', db.tables, async () => {
        if (newIngredient) await list('ingredients').add(newIngredient as Stored);
        const known = await list('ingredients').where('id').equals(bottle.ingredientId).count();
        if (known === 0) throw new Error(`There is no ingredient with id "${bottle.ingredientId}"`);
        await list('bottles').add(bottle as Stored);
      });
    },

    /** Deletes a bottle for good, and drops it from any recipe that preferred it. */
    async deleteBottle(id: Id): Promise<void> {
      await db.transaction('rw', db.tables, async () => {
        await list('bottles').where('id').equals(id).delete();
        await db.table<Recipe>('recipes').toCollection().modify((recipe) => {
          for (const line of recipe.ingredients) {
            line.preferredBottleIds = line.preferredBottleIds.filter((b) => b !== id);
          }
        });
      });
    },

    /** Deletes recipes and every mention of them, except in the make log, which is history. */
    async deleteRecipes(ids: Id[]): Promise<void> {
      const keep = (id: Id) => !ids.includes(id);
      await db.transaction('rw', db.tables, async () => {
        if ((await list('recipes').where('id').anyOf(ids).delete()) === 0) return;
        await list('recipeUserData').where('recipeId').anyOf(ids).delete();
        await db.table<Collection>('collections').toCollection().modify((c) => { c.recipeIds = c.recipeIds.filter(keep); });
        await db.table<Substitution>('substitutions').toCollection().modify((s) => {
          if (s.recipeIds) s.recipeIds = s.recipeIds.filter(keep);
        });
      });
    },

    async setPantryStatus(ingredientId: Id, status: PantryItem['status']): Promise<void> {
      const updated = await db.table<PantryItem>('pantry').where('ingredientId').equals(ingredientId).modify({ status });
      if (updated === 0) throw new Error(`There is no pantry item for "${ingredientId}"`);
    },

    /** Keeps any rating and notes the recipe already has. */
    async setFavorite(recipeId: Id, favorite: boolean): Promise<void> {
      await db.transaction('rw', db.tables, async () => {
        const known = await list('recipes').where('id').equals(recipeId).count();
        if (known === 0) throw new Error(`There is no recipe with id "${recipeId}"`);
        const updated = await db.table<RecipeUserData>('recipeUserData').where('recipeId').equals(recipeId).modify({ favorite });
        if (updated === 0) await list('recipeUserData').add({ recipeId, favorite, rating: null, personalNotes: '' } as Stored);
      });
    },

    close: () => db.close(),
  };
}

export type LocalStore = ReturnType<typeof openBarStore>;
