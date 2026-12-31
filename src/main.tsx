import './oldBrowsers';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import added from '../added-drinks.json';
import original from '../bar-data.json';
import { App } from './App';
import { openBarStore, type BarStore } from './data';
import { withAdditions, type Additions } from './domain/additions';
import { withPlainNames } from './domain/names';
import '@fontsource/shrikhand';
import '@fontsource-variable/karla';
import './styles.css';

/** Recipes taken out of the app. bar-data.json stays as it was, so they are removed after it loads. */
const REMOVED_RECIPES = [
  'clarified-mexican-chocolate-punch',
  // Shots. The Mangled Frog Shot came back, from added-drinks.json, as mangled-frog.
  'b-52', 'baby-guinness', 'mangled-frog-shot', 'melon-cream-shot',
];

function openLocalStore(): BarStore {
  const local = openBarStore();
  const ready = local.seedIfNeeded(withAdditions(original, added))
    .then(() => local.addDrinks(added as Additions))
    .then(() => local.deleteRecipes(REMOVED_RECIPES));
  // Asks the browser not to clear the data when space runs low. The app still works if it says no.
  void navigator.storage?.persist?.().catch(() => false);
  return {
    ...local,
    watch(next, error) {
      let stop: (() => void) | undefined;
      let stopped = false;
      ready.then(() => { if (!stopped) stop = local.watch(next, error); }, error);
      return () => { stopped = true; stop?.(); };
    },
  };
}

const saved = openLocalStore();
const store: BarStore = { ...saved, watch: (next, error) => saved.watch((data) => next(withPlainNames(data)), error) };

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App store={store} />
  </StrictMode>,
);
