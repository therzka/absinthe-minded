import { useMemo } from 'react';
import { filterRecipes, groupByMatch, NO_FILTERS } from '../domain/filters';
import { suggestionOrder } from '../domain/suggest';
import { useBar } from '../ui/BarContext';
import { Suggestion } from '../ui/Suggestion';

const today = () => new Date().toLocaleDateString('en-CA');

/** One screen, no scrolling: a drink to make now. */
export function Home() {
  const { data, matches, filters: { noNuts, noDairy }, suggestion } = useBar();
  // Read on every render, so a screen left on overnight moves to the new day's drinks.
  const day = today();

  const order = useMemo(() => {
    // Browsing filters stay on Drinks. Allergy filters apply here too, so nobody is offered something unsafe.
    const { ready, swap } = groupByMatch(filterRecipes(data, matches, { ...NO_FILTERS, noNuts, noDairy }), matches);
    return suggestionOrder([...ready, ...swap], data.ingredients, matches, day);
  }, [data, matches, noNuts, noDairy, day]);
  const recipe = order[((suggestion % order.length) + order.length) % order.length] ?? null;

  return (
    <main id="main" className="home">
      <title>Absinthe Minded</title>
      <Suggestion recipe={recipe} hasMore={order.length > 1} />
    </main>
  );
}
