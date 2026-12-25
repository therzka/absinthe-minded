import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { BarStore } from '../data';
import { loadVolumeSystem, saveVolumeSystem } from '../data/preferences';
import type { VolumeSystem } from '../domain/amounts';
import { assignBackdrops, type DrinkColors } from './color';
import { NO_FILTERS, type RecipeFilters } from '../domain/filters';
import { matchAll, type RecipeMatch } from '../domain/matching';
import type { BarFile, Bottle, Ingredient } from '../domain/schema';

/** Whether Drinks lists what can be made now, or everything. */
export type Scope = 'now' | 'all';

interface Bar {
  data: BarFile;
  matches: Map<string, RecipeMatch>;
  ingredients: Map<string, Ingredient>;
  backdrops: Map<string, DrinkColors>;
  filters: RecipeFilters;
  setFilters: (filters: RecipeFilters) => void;
  search: string;
  setSearch: (search: string) => void;
  volume: VolumeSystem;
  setVolume: (volume: VolumeSystem) => void;
  scope: Scope;
  setScope: (scope: Scope) => void;
  /** How far along today's suggestions we are. Can be negative after swiping back. */
  suggestion: number;
  stepSuggestion: (by: number) => void;
  /** Clears what the last person was looking for. Allergy filters stay, because forgetting one could hurt someone. */
  startOver: () => void;
  /** Saves the answer and offers to undo it. */
  answerPantry: (ingredientId: string, status: 'have' | 'out') => void;
  setBottleStock: (bottleId: string, status: 'have' | 'out') => void;
  addBottle: (bottle: Bottle, newIngredient?: Ingredient) => void;
  editBottle: (bottle: Bottle, changes: Partial<Omit<Bottle, 'id'>>, newIngredient?: Ingredient) => void;
  deleteBottle: (bottle: Bottle) => void;
  favorites: Set<string>;
  setFavorite: (recipeId: string, favorite: boolean) => void;
}

interface Toast {
  text: string;
  undo?: () => void;
}
const TOAST_MS = 8000;

const BarContext = createContext<Bar | null>(null);

export function useBar(): Bar {
  const bar = use(BarContext);
  if (!bar) throw new Error('useBar must be used inside BarProvider');
  return bar;
}

export function BarProvider({ store, children }: {
  store: BarStore;
  children: ReactNode;
}) {
  const [data, setData] = useState<BarFile>();
  const [error, setError] = useState<string | null>(null);
  // Kept here so filters and search survive opening a recipe and coming back.
  const [filters, setFilters] = useState(NO_FILTERS);
  const [search, setSearch] = useState('');
  const [scope, setScope] = useState<Scope>('now');
  const [suggestion, setSuggestion] = useState(0);
  const [toast, setToast] = useState<Toast | null>(null);
  const [volume, setVolumeState] = useState(loadVolumeSystem);

  useEffect(
    () => store.watch(setData, (e) => setError(e instanceof Error ? e.message : String(e))),
    [store],
  );

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const stepSuggestion = useCallback((by: number) => setSuggestion((n) => n + by), []);

  const startOver = useCallback(() => {
    setFilters(({ noNuts, noDairy }) => ({ ...NO_FILTERS, noNuts, noDairy }));
    setSearch('');
    setScope('now');
  }, []);

  /** Saves a change, then says so with a way back. */
  const save = useCallback((change: () => Promise<void>, text: string, undo?: () => Promise<void>) => {
    const failed = () => setToast({ text: 'That was not saved. Try again.' });
    change().then(
      () => setToast({ text, undo: undo && (() => { undo().then(() => setToast(null), failed); }) }),
      failed,
    );
  }, []);

  const answerPantry = useCallback((id: string, status: 'have' | 'out') => {
    const before = data?.pantry.find((p) => p.ingredientId === id)?.status;
    if (!before || before === status) return;
    const name = data?.ingredients.find((i) => i.id === id)?.name ?? id;
    save(
      () => store.setPantryStatus(id, status),
      `${name}: ${status === 'have' ? 'have it' : 'out'}`,
      () => store.setPantryStatus(id, before),
    );
  }, [data, save, store]);

  const setBottleStock = useCallback((id: string, status: 'have' | 'out') => {
    const bottle = data?.bottles.find((b) => b.id === id);
    const next = status === 'have' ? 'in-stock' : 'finished';
    if (!bottle || bottle.status === next) return;
    save(
      () => store.updateBottle(id, { status: next }),
      `${bottle.name}: ${status === 'have' ? 'have it' : 'out'}`,
      () => store.updateBottle(id, { status: bottle.status }),
    );
  }, [data, save, store]);

  const addBottle = useCallback((bottle: Bottle, newIngredient?: Ingredient) => {
    save(() => store.addBottle(bottle, newIngredient), `${bottle.name} added`, () => store.deleteBottle(bottle.id));
  }, [save, store]);

  const editBottle = useCallback((bottle: Bottle, changes: Partial<Omit<Bottle, 'id'>>, newIngredient?: Ingredient) => {
    const { id, ...before } = bottle;
    save(() => store.updateBottle(id, changes, newIngredient), `${changes.name ?? bottle.name} saved`, () => store.updateBottle(id, before));
  }, [save, store]);

  const deleteBottle = useCallback((bottle: Bottle) => {
    save(() => store.deleteBottle(bottle.id), `${bottle.name} deleted`);
  }, [save, store]);

  // The heart itself shows that it worked, so only a failure needs words.
  const setFavorite = useCallback((recipeId: string, favorite: boolean) => {
    store.setFavorite(recipeId, favorite).catch(() => setToast({ text: 'That was not saved. Try again.' }));
  }, [store]);

  const recipes = data?.recipes;
  const ingredientList = data?.ingredients;
  const backdrops = useMemo(
    () => assignBackdrops(recipes ?? [], new Map(ingredientList?.map((i) => [i.id, i]))),
    [recipes, ingredientList],
  );

  const bar = useMemo<Bar | null>(() => data ? {
    data,
    matches: matchAll(data),
    ingredients: new Map(data.ingredients.map((i) => [i.id, i])),
    backdrops,
    filters, setFilters, search, setSearch, volume, scope, setScope, suggestion, stepSuggestion, startOver,
    favorites: new Set(data.recipeUserData.filter((u) => u.favorite).map((u) => u.recipeId)),
    answerPantry, setBottleStock, addBottle, editBottle, deleteBottle, setFavorite,
    setVolume: (value) => { setVolumeState(value); saveVolumeSystem(value); },
  } : null, [
    data, backdrops, filters, search, volume, scope, suggestion, stepSuggestion, startOver,
    answerPantry, setBottleStock, addBottle, editBottle, deleteBottle, setFavorite,
  ]);

  // Data that arrives late replaces the error, and an error after that leaves the last known stock on screen.
  if (error && !data) {
    return (
      <main className="page" role="alert">
        <h1>Your bar could not be opened</h1>
        <p>{error}</p>
        <p>Reload the page to try again. Nothing has been deleted.</p>
      </main>
    );
  }
  if (!bar) return <main className="page" aria-busy="true"><p>Opening your bar…</p></main>;
  return (
    <BarContext value={bar}>
      {children}
      <div className="toast-area" role="status">
        {toast && (
          <div className="toast">
            <span>{toast.text}</span>
            {toast.undo && <button type="button" onClick={toast.undo}>Undo</button>}
          </div>
        )}
      </div>
    </BarContext>
  );
}
