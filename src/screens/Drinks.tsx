import { useMemo } from 'react';
import { filterRecipes, groupByMatch, NO_FILTERS } from '../domain/filters';
import type { Recipe } from '../domain/schema';
import { ActiveFilters } from '../ui/ActiveFilters';
import { BackButton } from '../ui/BackButton';
import { useBar } from '../ui/BarContext';
import { DrinkTile } from '../ui/DrinkTile';
import { Heart } from '../ui/Heart';
import { Filters } from '../ui/FilterSheet';

const byName = (a: Recipe, b: Recipe) => a.name.localeCompare(b.name);

export function Drinks() {
  const { data, matches, favorites, filters, setFilters, search, setSearch, scope, setScope } = useBar();
  const { now, later } = useMemo(() => {
    const groups = groupByMatch(filterRecipes(data, matches, filters, search), matches);
    return { now: [...groups.ready, ...groups.swap].sort(byName), later: [...groups.check, ...groups.missing] };
  }, [data, matches, filters, search]);
  const shown = scope === 'now' ? now.length : now.length + later.length;
  const clear = () => { setSearch(''); setFilters(NO_FILTERS); };

  return (
    <main id="main">
      <title>Drinks | Absinthe Minded</title>
      <div className="inset back-bar title-bar"><BackButton /><h1 tabIndex={-1}>Drinks</h1></div>
      <div className="inset">
        <div className="segmented segmented-wide" role="group" aria-label="Show">
          <button type="button" aria-pressed={scope === 'now'} onClick={() => setScope('now')}>In stock ({now.length})</button>
          <button type="button" aria-pressed={scope === 'all'} onClick={() => setScope('all')}>All ({now.length + later.length})</button>
        </div>
        <div className="search-row">
          <label className="search">
            <span className="visually-hidden">Search by name, ingredient or flavor</span>
            <input type="search" placeholder="Search" value={search} onChange={(e) => setSearch(e.target.value)} autoComplete="off" enterKeyHint="search" />
          </label>
          <Filters doneLabel={`Show ${shown} ${shown === 1 ? 'drink' : 'drinks'}`} />
        </div>
        {favorites.size > 0 && !filters.favorites && (
          <button type="button" className="chip favorites-chip" onClick={() => setFilters({ ...filters, favorites: true })}>
            <Heart filled /> Favorites
          </button>
        )}
        <ActiveFilters />
      </div>

      {shown === 0 && (
        <div className="empty inset" role="status">
          <p>{later.length > 0 ? `Nothing in stock matches, but ${later.length === 1 ? '1 other drink does' : `${later.length} other drinks do`}.` : 'Nothing matches. Try fewer words or filters.'}</p>
          {later.length > 0 && <button type="button" className="button button-main" onClick={() => setScope('all')}>Show all matches</button>}
          <button type="button" className="button" onClick={clear}>Clear search and filters</button>
        </div>
      )}
      {now.length > 0 && <ul className="tiles">{now.map((r) => <DrinkTile key={r.id} recipe={r} />)}</ul>}
      {scope === 'all' && later.length > 0 && (
        <section aria-labelledby="later">
          <h2 id="later" className="inset list-head">Need something first</h2>
          <ul className="tiles">{later.map((r) => <DrinkTile key={r.id} recipe={r} showStatus />)}</ul>
        </section>
      )}
    </main>
  );
}
