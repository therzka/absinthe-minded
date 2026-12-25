import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import seed from '../bar-data.json';
import { App } from './App';
import { openBarStore, type BarStore } from './data';
import { openSharedStore, type ArtifactDb } from './data/sharedStore';
import { withPlainNames } from './domain/names';
import '@fontsource/shrikhand';
import '@fontsource-variable/karla';
import './styles.css';

/** Recipes Tali has taken out. bar-data.json stays as it was, so they are removed after it loads. */
const REMOVED_RECIPES = [
  'clarified-mexican-chocolate-punch',
  // Shots
  'b-52', 'baby-guinness', 'mangled-frog-shot', 'melon-cream-shot', 'melon-glitter-drop',
];

declare global {
  interface Window {
    /** Only there inside a claude.ai artifact. */
    claude?: { use(name: 'db'): Promise<ArtifactDb | null> };
  }
}

function openLocalStore(): BarStore {
  const local = openBarStore();
  const ready = local.seedIfNeeded(seed).then(() => local.deleteRecipes(REMOVED_RECIPES));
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

const saved = import.meta.env.MODE === 'artifact'
  ? openSharedStore(seed, REMOVED_RECIPES, async () => (await window.claude?.use('db')) ?? null)
  : openLocalStore();
const store: BarStore = { ...saved, watch: (next, error) => saved.watch((data) => next(withPlainNames(data)), error) };

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App store={store} />
  </StrictMode>,
);
