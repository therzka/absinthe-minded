import { flavorsOf } from '../domain/flavors';
import type { Recipe } from '../domain/schema';
import { useBar } from './BarContext';
import { FLAVOR_LABEL } from './labels';

/** Labels, not buttons. The hidden commas keep screen readers from running the words together. */
export function FlavorPills({ recipe }: { recipe: Recipe }) {
  const { data } = useBar();
  const flavors = flavorsOf(recipe, data.ingredients);
  if (flavors.length === 0) return null;
  return (
    <span className="pills">
      {flavors.map((flavor, i) => (
        <span key={flavor} className="pill">
          {FLAVOR_LABEL[flavor]}
          {i < flavors.length - 1 && <span className="visually-hidden">, </span>}
        </span>
      ))}
    </span>
  );
}
