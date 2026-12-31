import { useRef, useState, type PointerEvent } from 'react';
import { Link } from 'react-router';
import type { RecipeMatch } from '../domain/matching';
import type { Recipe } from '../domain/schema';
import { useBar } from './BarContext';
import { drinkStyle } from './DrinkTile';
import { FlavorPills } from './FlavorPills';
import { Glass } from './Glass';
import { nameOf, type IngredientMap } from './status';
import { useFitHeight } from './useFitHeight';

const SWIPE_PX = 60;

const article = (name: string) => {
  if (/^the /i.test(name)) return '';
  return /^[aeiou]/i.test(name.normalize('NFD')) ? ' an' : ' a';
};

/** What would really be poured, so a swap shows the bottle that stands in. */
function contents(match: RecipeMatch, ingredients: IngredientMap): string {
  return [...new Set(match.lines.map((l) => nameOf(ingredients, l.usingIngredientId ?? l.ingredientId)))].join(', ');
}

/** One drink that can be made right now. Swipe, or press the button, for another. */
export function Suggestion({ recipe, hasMore }: { recipe: Recipe | null; hasMore: boolean }) {
  const { matches, ingredients, backdrops, stepSuggestion } = useBar();
  const hero = useFitHeight(recipe?.id ?? '');
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const [asked, setAsked] = useState(false);

  const step = (by: number) => {
    setAsked(true);
    stepSuggestion(by);
  };
  const onPointerUp = (event: PointerEvent) => {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start) return;
    const [dx, dy] = [event.clientX - start.x, event.clientY - start.y];
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > 2 * Math.abs(dy)) step(dx < 0 ? 1 : -1);
  };

  if (!recipe) {
    return (
      <section className="hero hero-empty" aria-labelledby="suggestion">
        <div className="hero-text">
          <h1 id="suggestion" tabIndex={-1}>Nothing to suggest yet</h1>
          <p>Mark what you have in the inventory, and a drink will show up here.</p>
        </div>
        <div className="hero-actions">
          <Link className="button button-ink" to="/inventory">Open inventory</Link>
        </div>
      </section>
    );
  }

  const match = matches.get(recipe.id)!;
  return (
    <section
      ref={hero}
      className="hero"
      style={drinkStyle(recipe, backdrops)}
      aria-labelledby="suggestion"
      onPointerDown={(e) => { swipeStart.current = { x: e.clientX, y: e.clientY }; }}
      onPointerUp={onPointerUp}
      onPointerCancel={() => { swipeStart.current = null; }}
    >
      <div className="hero-text">
        <h1 id="suggestion" tabIndex={-1}><span>How about{article(recipe.name)}</span> {recipe.name}</h1>
        <p><FlavorPills recipe={recipe} /></p>
      </div>
      <Glass key={recipe.id} recipe={recipe} ingredients={ingredients} large />
      <p className="hero-contents">{contents(match, ingredients)}{recipe.testStatus === 'untested' && <span>Untested recipe</span>}</p>
      <div className="hero-actions">
        <Link className="button button-ink" to={`/drinks/${recipe.id}`} draggable={false}>Make this</Link>
        {hasMore && (
          <button type="button" className="button button-outline" onClick={() => step(1)}>Something else</button>
        )}
      </div>
      {/* Announces a drink someone asked for. Changes made while nobody is touching the screen stay quiet. */}
      <p className="visually-hidden" role="status">{asked ? recipe.name : ''}</p>
    </section>
  );
}
