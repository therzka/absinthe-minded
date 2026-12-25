import { useMemo } from 'react';
import { baseSpiritOptions, NO_FILTERS, type RecipeFilters } from '../domain/filters';
import { useBar } from './BarContext';
import { FLAVOR_LABEL, METHOD_LABEL } from './labels';

/** Every filter that is on, each removable in one tap, so a short list is never a mystery. */
export function ActiveFilters() {
  const { data, filters, setFilters } = useBar();
  const spiritNames = useMemo(() => new Map(baseSpiritOptions(data).map((s) => [s.id, s.name])), [data]);

  const active: { key: string; label: string; without: Partial<RecipeFilters> }[] = [];
  if (filters.favorites) active.push({ key: 'favorites', label: 'Favorites', without: { favorites: false } });
  if (filters.noNuts) active.push({ key: 'noNuts', label: 'No nuts', without: { noNuts: false } });
  if (filters.noDairy) active.push({ key: 'noDairy', label: 'No dairy', without: { noDairy: false } });
  for (const f of filters.flavors) {
    active.push({ key: `flavor-${f}`, label: FLAVOR_LABEL[f], without: { flavors: filters.flavors.filter((x) => x !== f) } });
  }
  for (const s of filters.spirits) {
    active.push({ key: `spirit-${s}`, label: spiritNames.get(s) ?? s, without: { spirits: filters.spirits.filter((x) => x !== s) } });
  }
  for (const m of filters.methods) {
    active.push({ key: `method-${m}`, label: METHOD_LABEL[m], without: { methods: filters.methods.filter((x) => x !== m) } });
  }
  for (const c of filters.collections) {
    const label = data.collections.find((x) => x.id === c)?.name ?? c;
    active.push({ key: `collection-${c}`, label, without: { collections: filters.collections.filter((x) => x !== c) } });
  }
  if (active.length === 0) return null;

  return (
    <ul className="chips active-filters" aria-label="Filters that are on">
      {active.map(({ key, label, without }) => (
        <li key={key}>
          <button type="button" className="chip chip-on" aria-label={`Remove filter: ${label}`} onClick={() => setFilters({ ...filters, ...without })}>
            {label}
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5 L15 15 M15 5 L5 15" /></svg>
          </button>
        </li>
      ))}
      {active.length > 1 && (
        <li><button type="button" className="text-button" onClick={() => setFilters(NO_FILTERS)}>Clear all</button></li>
      )}
    </ul>
  );
}
