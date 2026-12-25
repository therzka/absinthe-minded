import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { openBarStore } from './data';
import '@fontsource/shrikhand';
import '@fontsource-variable/karla';
import './styles.css';

const store = openBarStore();
/** Recipes Tali has taken out. bar-data.json stays as it was, so they are removed after it loads. */
const REMOVED_RECIPES = [
  'clarified-mexican-chocolate-punch',
  // Shots
  'b-52', 'baby-guinness', 'mangled-frog-shot', 'melon-cream-shot', 'melon-glitter-drop',
];
const ready = import('../bar-data.json')
  .then((seed) => store.seedIfNeeded(seed.default))
  .then(() => store.deleteRecipes(REMOVED_RECIPES));

// Asks the browser not to clear the data when space runs low. The app still works if it says no.
void navigator.storage?.persist?.().catch(() => false);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App store={store} ready={ready} />
  </StrictMode>,
);
