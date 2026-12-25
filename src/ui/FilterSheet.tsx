import { useMemo, useRef, type ReactNode } from 'react';
import { baseSpiritOptions, countFilters, NO_FILTERS } from '../domain/filters';
import { FLAVORS } from '../domain/flavors';
import type { Recipe } from '../domain/schema';
import { useBar } from './BarContext';
import { FLAVOR_LABEL, METHOD_LABEL } from './labels';

const toggle = <T,>(list: T[], value: T) => list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

function Chip({ on, onToggle, children }: { on: boolean; onToggle: () => void; children: ReactNode }) {
  return <button type="button" className="chip" aria-pressed={on} onClick={onToggle}>{children}</button>;
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return <fieldset><legend>{title}</legend><div className="chips">{children}</div></fieldset>;
}

/** The Filters button, and the sheet it opens. */
export function Filters({ doneLabel }: { doneLabel: string }) {
  const { data, filters, setFilters } = useBar();
  const dialog = useRef<HTMLDialogElement>(null);
  const spirits = useMemo(() => baseSpiritOptions(data), [data]);
  const count = countFilters(filters);
  const hasFavorites = filters.favorites || data.recipeUserData.some((u) => u.favorite);

  return (
    <>
      <button type="button" className="button filter-button" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5 H17 M6 10 H14 M8.500 15 H11.500" /></svg>
        {count > 0 ? `Filters, ${count} on` : 'Filters'}
      </button>
      <dialog
        ref={dialog}
        className="sheet"
        aria-label="Filters"
        onClick={(e) => { if (e.target === e.currentTarget) dialog.current?.close(); }}
      >
        <div className="sheet-body">
          <Group title="Flavor">
            {FLAVORS.map((f) => (
              <Chip
                key={f}
                on={filters.flavors.includes(f)}
                onToggle={() => setFilters({ ...filters, flavors: toggle(filters.flavors, f) })}
              >
                {FLAVOR_LABEL[f]}
              </Chip>
            ))}
          </Group>
          {filters.flavors.length > 1 && <p className="hint">Showing drinks that have all of these flavors.</p>}
          <Group title="Good for everyone">
            {hasFavorites && (
              <Chip on={filters.favorites} onToggle={() => setFilters({ ...filters, favorites: !filters.favorites })}>
                Favorites
              </Chip>
            )}
            <Chip on={filters.noNuts} onToggle={() => setFilters({ ...filters, noNuts: !filters.noNuts })}>No nuts</Chip>
            <Chip on={filters.noDairy} onToggle={() => setFilters({ ...filters, noDairy: !filters.noDairy })}>No dairy</Chip>
          </Group>
          {(filters.noNuts || filters.noDairy) && <p className="hint">Always check the actual label too.</p>}
          <Group title="Base spirit">
            {spirits.map((s) => (
              <Chip
                key={s.id}
                on={filters.spirits.includes(s.id)}
                onToggle={() => setFilters({ ...filters, spirits: toggle(filters.spirits, s.id) })}
              >
                {s.name}
              </Chip>
            ))}
          </Group>
          <Group title="Method">
            {(Object.keys(METHOD_LABEL) as Recipe['method'][]).map((m) => (
              <Chip
                key={m}
                on={filters.methods.includes(m)}
                onToggle={() => setFilters({ ...filters, methods: toggle(filters.methods, m) })}
              >
                {METHOD_LABEL[m]}
              </Chip>
            ))}
          </Group>
          <Group title="Collection">
            {data.collections.map((c) => (
              <Chip
                key={c.id}
                on={filters.collections.includes(c.id)}
                onToggle={() => setFilters({ ...filters, collections: toggle(filters.collections, c.id) })}
              >
                {c.name}
              </Chip>
            ))}
          </Group>
        </div>
        <div className="sheet-actions">
          <button type="button" className="button" disabled={count === 0} onClick={() => setFilters(NO_FILTERS)}>
            Clear all
          </button>
          <button type="button" className="button button-main" onClick={() => dialog.current?.close()}>
            {doneLabel}
          </button>
        </div>
      </dialog>
    </>
  );
}
