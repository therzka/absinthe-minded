import type { CSSProperties } from 'react';
import { Link } from 'react-router';
import type { Recipe } from '../domain/schema';
import { useBar } from './BarContext';
import type { DrinkColors } from './color';
import { FlavorPills } from './FlavorPills';
import { Heart } from './Heart';
import { Glass } from './Glass';
import { blockerText, StatusIcon, STATUS_WORD } from './status';

export function drinkStyle(recipe: Recipe, backdrops: Map<string, DrinkColors>): CSSProperties {
  const { fill, ink, onInk } = backdrops.get(recipe.id)!;
  // The longest word decides how large the name can be without breaking mid-word.
  const width = (word: string) => [...word].reduce((sum, letter) => sum + (/[mw]/i.test(letter) ? 1.7 : 1), 0);
  const longest = Math.max(...recipe.name.split(/[\s-]+/).map(width));
  return { '--fill': fill, '--ink': ink, '--on-ink': onInk, '--longest': longest } as CSSProperties;
}

/** `showStatus` is for lists that include drinks you cannot make yet. */
export function DrinkTile({ recipe, showStatus = false }: { recipe: Recipe; showStatus?: boolean }) {
  const { matches, ingredients, backdrops, favorites } = useBar();
  const match = matches.get(recipe.id)!;

  return (
    <li>
      <Link className="tile" to={`/drinks/${recipe.id}`} style={drinkStyle(recipe, backdrops)}>
        <span className="tile-name">
          {recipe.name}
          {favorites.has(recipe.id) && <> <Heart filled /><span className="visually-hidden">Favorite</span></>}
        </span>
        <FlavorPills recipe={recipe} />
        <Glass recipe={recipe} ingredients={ingredients} />
        {(showStatus || recipe.testStatus === 'untested') && (
          <span className="tile-foot">
            {showStatus && (
              <span className="tile-status">
                <StatusIcon status={match.status} />
                <span>{blockerText(match, ingredients) ?? STATUS_WORD[match.status]}</span>
              </span>
            )}
            {recipe.testStatus === 'untested' && <span>Untested recipe</span>}
          </span>
        )}
      </Link>
    </li>
  );
}
