import { useEffect, useRef } from 'react';
import { createHashRouter, Link, NavLink, Outlet, ScrollRestoration, useLocation, useNavigate } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import type { BarStore } from './data';
import { Drinks } from './screens/Drinks';
import { Home } from './screens/Home';
import { Inventory } from './screens/Inventory';
import { RecipePage } from './screens/RecipePage';
import { BarProvider, useBar } from './ui/BarContext';
import { watchIdle } from './ui/idle';
import { useWakeLock } from './ui/useWakeLock';

/** On home, a new drink every minute keeps the screen worth a glance. */
const ROTATE_MS = 60 * 1000;
/** Anywhere else, long enough to shake and serve a round without the recipe disappearing. */
const RESET_MS = 10 * 60 * 1000;

/** Remembered while moving between screens, but forgotten on restart, so the suggestion is always seen first. */
const SCROLL_KEY = 'absinthe-minded:scroll';
try {
  sessionStorage.removeItem(SCROLL_KEY);
} catch {
  // Storage is blocked, so there is nothing to forget.
}

function Layout() {
  const { pathname } = useLocation();
  const previous = useRef(pathname);
  const navigate = useNavigate();
  const { startOver, stepSuggestion } = useBar();
  useWakeLock();

  // Left alone, the screen goes back to home, ready for the next person.
  useEffect(() => watchIdle(window, RESET_MS, () => {
    startOver();
    void navigate('/');
  }), [navigate, startOver]);

  useEffect(() => {
    if (pathname !== '/') return;
    return watchIdle(window, ROTATE_MS, () => {
      if (!document.querySelector('dialog[open]')) stepSuggestion(1);
    });
  }, [pathname, stepSuggestion]);

  // Tells keyboard and screen reader users that the screen changed. Skipped on first load.
  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
    document.querySelector('h1')?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <>
      <button type="button" className="skip" onClick={() => document.querySelector('h1')?.focus()}>Skip to content</button>
      <Outlet />
      <nav className="tabs" aria-label="Main">
        <NavLink to="/drinks">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4 H19 V20 H5 Z M9 9 H15 M9 13 H15" /></svg>
          Browse drinks
        </NavLink>
        <NavLink to="/inventory">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 3 H14 V8 Q17 10 17 13 V21 H7 V13 Q7 10 10 8 Z M7 15 H17" /></svg>
          Inventory
        </NavLink>
      </nav>
      <ScrollRestoration storageKey={SCROLL_KEY} />
    </>
  );
}

function NotFound() {
  return <main className="page" id="main"><h1 tabIndex={-1}>Nothing here</h1><p><Link to="/">Go home</Link></p></main>;
}

// Hash addresses work offline and on any static host, with no server rules.
const router = createHashRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/drinks', element: <Drinks /> },
      { path: '/inventory', element: <Inventory /> },
      { path: '/drinks/:recipeId', element: <RecipePage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

export function App({ store, ready }: { store: BarStore; ready: Promise<void> }) {
  return <BarProvider store={store} ready={ready}><RouterProvider router={router} /></BarProvider>;
}
