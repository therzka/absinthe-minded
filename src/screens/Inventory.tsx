import { useMemo, useState } from 'react';
import { pantryQuestions } from '../domain/filters';
import type { Bottle, Ingredient, PantryItem } from '../domain/schema';
import { searchStock, stockItems, type StockItem } from '../domain/stock';
import { BackButton } from '../ui/BackButton';
import { useBar } from '../ui/BarContext';
import { BottleSheet } from '../ui/BottleSheet';
import { CATEGORY_LABEL } from '../ui/labels';

type View = PantryItem['status'];
const VIEWS: { view: View; label: string; empty: string }[] = [
  { view: 'have', label: 'In stock', empty: 'Nothing is in stock. Add a bottle, or mark something as in.' },
  { view: 'unknown', label: 'Not sure', empty: 'Every item has an answer.' },
  { view: 'out', label: 'Out', empty: 'Nothing is out of stock.' },
];

export function Inventory() {
  const { data, matches } = useBar();
  const [view, setView] = useState<View>('have');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Bottle | 'new' | null>(null);

  const items = useMemo(() => stockItems(data), [data]);
  const waiting = useMemo(
    () => new Map(pantryQuestions(data, matches).map((q) => [q.ingredientId, q.recipeCount])),
    [data, matches],
  );
  const searching = query.trim() !== '';
  const found = searching ? searchStock(items, query) : items.filter((i) => i.status === view);

  const row = (item: StockItem) => (
    <StockRow
      key={`${item.kind}-${item.id}`}
      item={item}
      drinksWaiting={item.kind === 'pantry' ? waiting.get(item.id) : undefined}
      onEdit={item.kind === 'bottle' ? () => setEditing(data.bottles.find((b) => b.id === item.id)!) : undefined}
    />
  );

  return (
    <main id="main" className="inset">
      <title>Inventory | Absinthe Minded</title>
      <div className="back-bar"><BackButton /></div>
      <div className="section-head">
        <h1 tabIndex={-1}>Inventory</h1>
        <button type="button" className="button button-main" onClick={() => setEditing('new')}>Add a bottle</button>
      </div>

      <label className="search">
        <span>Search everything</span>
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" enterKeyHint="search" />
      </label>

      {!searching && (
        <div className="segmented segmented-wide" role="group" aria-label="Show">
          {VIEWS.map((v) => (
            <button key={v.view} type="button" aria-pressed={view === v.view} onClick={() => setView(v.view)}>
              {v.label}, {items.filter((i) => i.status === v.view).length}
            </button>
          ))}
        </div>
      )}

      {found.length === 0 && (
        <p className="empty" role="status">
          {searching ? `Nothing called “${query.trim()}”. Try part of the name, or add it as a bottle.` : VIEWS.find((v) => v.view === view)!.empty}
        </p>
      )}

      {searching ? <ul className="stock">{found.map(row)}</ul>
        : view === 'unknown' ? (
          // The answers that open up the most drinks come first.
          <ul className="stock">
            {[...found].sort((a, b) => (waiting.get(b.id) ?? 0) - (waiting.get(a.id) ?? 0)).map(row)}
          </ul>
        ) : (Object.keys(CATEGORY_LABEL) as Ingredient['category'][]).map((category) => {
          const group = found.filter((i) => i.category === category);
          return group.length > 0 && (
            <section key={category} aria-labelledby={`category-${category}`}>
              <h2 id={`category-${category}`} className="stock-head">{CATEGORY_LABEL[category]}</h2>
              <ul className="stock">{group.map(row)}</ul>
            </section>
          );
        })}

      {editing && <BottleSheet key={editing === 'new' ? 'new' : editing.id} bottle={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </main>
  );
}

function StockRow({ item, drinksWaiting, onEdit }: { item: StockItem; drinksWaiting?: number; onEdit?: () => void }) {
  const { answerPantry, setBottleStock } = useBar();
  const mark = (status: 'have' | 'out') =>
    item.kind === 'bottle' ? setBottleStock(item.id, status) : answerPantry(item.id, status);
  const detail = [
    item.type,
    item.unconfirmed && 'Unconfirmed',
    drinksWaiting && (drinksWaiting === 1 ? '1 drink needs it' : `${drinksWaiting} drinks need it`),
  ].filter(Boolean).join(', ');
  const label = <><strong>{item.name}</strong>{detail && <span className="hint">{detail}</span>}</>;

  return (
    <li>
      {onEdit
        ? <button type="button" className="stock-name" aria-label={`Edit ${item.name}`} onClick={onEdit}>{label}</button>
        : <span className="stock-name">{label}</span>}
      <div className="segmented" role="group" aria-label={item.name}>
        <button type="button" aria-pressed={item.status === 'have'} onClick={() => mark('have')}>In</button>
        <button type="button" aria-pressed={item.status === 'out'} onClick={() => mark('out')}>Out</button>
      </div>
    </li>
  );
}
