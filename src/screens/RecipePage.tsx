import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { allergensFor } from '../domain/allergens';
import { formatAmount } from '../domain/amounts';
import { NO_FILTERS } from '../domain/filters';
import { flavorsOf, type Flavor } from '../domain/flavors';
import { planPour, type PourLine } from '../domain/pour';
import type { Recipe } from '../domain/schema';
import { mentions } from '../domain/text';
import { BackButton } from '../ui/BackButton';
import { useBar } from '../ui/BarContext';
import { drinkStyle } from '../ui/DrinkTile';
import { Glass } from '../ui/Glass';
import { allergenText, FLAVOR_LABEL } from '../ui/labels';
import { Heart } from '../ui/Heart';
import { liquidColor } from '../ui/liquids';
import { nameOf, StatusIcon } from '../ui/status';

const QUICK_SERVINGS = [1, 2, 4, 12];

const GLASS_TEXT: Record<string, string> = { shot: 'Shot glass', highball: 'Highball glass', flute: 'Flute' };

export function RecipePage() {
  const { recipeId } = useParams();
  const { data } = useBar();
  const recipe = data.recipes.find((r) => r.id === recipeId);

  if (!recipe) {
    return (
      <main className="page" id="main">
        <title>Recipe not found | Absinthe Minded</title>
        <h1 tabIndex={-1}>This recipe isn’t here</h1>
        <p>It may have been deleted. <Link to="/drinks">See all drinks</Link></p>
      </main>
    );
  }
  // The key resets servings when moving from one recipe to another.
  return <RecipeDetails key={recipe.id} recipe={recipe} />;
}

function RecipeDetails({ recipe }: { recipe: Recipe }) {
  const { data, matches, ingredients, backdrops, volume, setVolume, favorites, setFavorite, setFilters, setSearch, setScope } = useBar();
  const navigate = useNavigate();
  const [servings, setServings] = useState(recipe.servings);

  const match = matches.get(recipe.id)!;
  const flavors = flavorsOf(recipe, data.ingredients);
  const glass = recipe.glass && !mentions(recipe.instructions, recipe.glass) ? (GLASS_TEXT[recipe.glass] ?? recipe.glass) : null;
  const lines = planPour(recipe, match, servings);
  const allergens = allergenText(allergensFor(recipe, data.ingredients, match));
  // Scaling cannot reach amounts written into the text, such as "5 g".
  const textHasAmounts = /\d/.test([recipe.instructions, ...recipe.ingredients.map((l) => l.note)].join(' '));


  const showFlavor = (flavor: Flavor) => {
    setSearch('');
    setFilters({ ...NO_FILTERS, flavors: [flavor] });
    setScope('now');
    void navigate('/drinks');
  };

  return (
    <main className="recipe" id="main">
      <title>{`${recipe.name} | Absinthe Minded`}</title>
      <header className="hero recipe-hero" style={drinkStyle(recipe, backdrops)}>
        <BackButton toPrevious />
        <button
          type="button"
          className="favorite"
          aria-label="Favorite"
          aria-pressed={favorites.has(recipe.id)}
          onClick={() => setFavorite(recipe.id, !favorites.has(recipe.id))}
        >
          <Heart filled={favorites.has(recipe.id)} />
        </button>
        <div className="hero-text">
          <h1 tabIndex={-1}>{recipe.name}</h1>
          {glass && <p className="hero-flavors">{glass}</p>}
        </div>
        <Glass recipe={recipe} ingredients={ingredients} />
      </header>

      <div className="page">
      {(allergens || recipe.testStatus === 'untested') && (
        <div className="notice">
          {allergens && <p><strong>{allergens}</strong> Check the label before serving.</p>}
          {recipe.testStatus === 'untested' && <p><strong>Untested recipe.</strong> Taste one before serving a round.</p>}
        </div>
      )}

      <section aria-labelledby="amounts">
        <div className="section-head">
          <h2 id="amounts" tabIndex={-1} aria-live="polite">For {servings} {servings === 1 ? 'drink' : 'drinks'}</h2>
          <div className="segmented" role="group" aria-label="Show volumes in">
            <button type="button" aria-pressed={volume === 'oz'} aria-label="Ounces, oz" onClick={() => setVolume('oz')}>oz</button>
            <button type="button" aria-pressed={volume === 'ml'} aria-label="Millilitres, ml" onClick={() => setVolume('ml')}>ml</button>
          </div>
        </div>

        <div className="servings" role="group" aria-label="Number of drinks">
          <div className="segmented">
            {QUICK_SERVINGS.map((n) => (
              <button key={n} type="button" aria-pressed={servings === n} aria-label={`${n} ${n === 1 ? 'drink' : 'drinks'}`} onClick={() => setServings(n)}>
                {n}
              </button>
            ))}
          </div>
          <div className="segmented">
            <button type="button" aria-label="One fewer drink" disabled={servings <= 1} onClick={() => setServings(servings - 1)}>−</button>
            <button type="button" aria-label="One more drink" onClick={() => setServings(servings + 1)}>+</button>
          </div>
        </div>

        {servings !== recipe.servings && textHasAmounts && (
          <p className="notice">
            Only the amounts below change. Amounts in the notes and method are still
            for {recipe.servings} {recipe.servings === 1 ? 'drink' : 'drinks'}.
          </p>
        )}

        <ul className="ingredients">
          {lines.map((line, i) => <IngredientLine key={i} line={line} />)}
        </ul>
        {(match.status === 'check' || match.status === 'missing') && (
          <Link className="source" to="/inventory">Update your inventory</Link>
        )}
      </section>

      <section className="method" aria-labelledby="method">
        <h2 id="method">Method</h2>
        <p className="instructions">{recipe.instructions}</p>
        {recipe.garnish && !mentions(recipe.instructions, recipe.garnish) && <p><strong>Garnish:</strong> {recipe.garnish}</p>}
        {recipe.notes && <p>{recipe.notes}</p>}
        {recipe.sourceUrl && (
          <p>
            <a className="source" href={recipe.sourceUrl} target="_blank" rel="noreferrer">
              Source: {new URL(recipe.sourceUrl).hostname.replace(/^www\./, '')}
            </a>
          </p>
        )}
      </section>

      {flavors.length > 0 && (
        <section aria-labelledby="flavors">
          <h2 id="flavors">More drinks that are</h2>
          <ul className="chips recipe-flavors">
            {flavors.map((f) => (
              <li key={f}><button type="button" className="chip" onClick={() => showFlavor(f)}>{FLAVOR_LABEL[f]}</button></li>
            ))}
          </ul>
        </section>
      )}
      </div>
    </main>
  );
}

function IngredientLine({ line }: { line: PourLine }) {
  const { ingredients, volume } = useBar();
  const { match, bottle } = line;
  const alternatives = line.alternativeIngredientIds.map((id) => nameOf(ingredients, id).toLowerCase());
  const name = nameOf(ingredients, line.ingredientId);
  const using = nameOf(ingredients, match.usingIngredientId);
  const standsIn = match.usingIngredientId !== line.ingredientId;
  const pour = bottle && `${bottle.name}${bottle.needsReview ? ' (unconfirmed)' : ''}`;

  // Having an ingredient is the normal case, so it goes without saying. Only what needs action gets a status.
  const status = {
    ready: null,
    swap: `Use ${pour ?? using} instead`,
    check: `Check if you have ${standsIn ? using.toLowerCase() : 'it'}`,
    missing: 'Missing',
  }[match.status];
  const details = [
    // "Campari" under "Campari" helps nobody.
    match.status === 'ready' && (pour && !(bottle.name === name) ? pour : standsIn && using),
    match.substitution?.notes,
    line.note,
  ].filter((text) => typeof text === 'string');

  return (
    <li>
      <span className="amount">{formatAmount(line.amount, line.unit, volume)}</span>
      <div>
        <p className="ingredient-name">
          <span className="swatch" style={{ background: liquidColor(ingredients.get(line.ingredientId)) }} aria-hidden="true" />
          {name}
          {alternatives.length > 0 && ` or ${alternatives.join(' or ')}`}
        </p>
        {status && <p className="ingredient-status"><StatusIcon status={match.status} /> <span>{status}</span></p>}
        {details.map((text) => <p key={text} className="ingredient-detail">{text}</p>)}
      </div>
    </li>
  );
}
