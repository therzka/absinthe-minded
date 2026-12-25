import { describe, expect, test } from 'vitest';
import { filterRecipes, NO_FILTERS } from '../src/domain/filters';
import { flavorsOf, type Flavor } from '../src/domain/flavors';
import { matchAll } from '../src/domain/matching';
import { scaleRecipe } from '../src/domain/scaling';
import { find, freshSeed } from './seed';

const flavors = (id: string) => {
  const d = freshSeed();
  return flavorsOf(find(d.recipes, id), d.ingredients);
};

describe('tags what a drink is known for', () => {
  test.each<[string, Flavor[]]>([
    ['negroni', ['bitter', 'herbal', 'strong']],
    ['daiquiri', ['sour']],
    ['fire-margarita', ['sour', 'spicy']],
    ['moscow-mule', ['spicy', 'bubbly']],
    ['elderflower-spritz', ['sweet', 'floral', 'bubbly']],
    ['basil-gimlet', ['sour', 'herbal']],
    ['rhino-white-russian', ['sweet', 'creamy', 'coffee']],
    ['tequila-sunrise', ['sweet', 'fruity']],
    ['manhattan', ['herbal', 'strong']],
  ])('%s', (id, expected) => {
    expect(flavors(id)).toEqual(expected);
  });
});

test('citrus cancels out sweetness, so a sour made with syrup is not sweet', () => {
  expect(flavors('whiskey-sour')).not.toContain('sweet');
});

test('two dashes of bitters do not make a drink bitter', () => {
  expect(flavors('army-and-navy')).not.toContain('bitter');
});

test('spicy means heat, so spiced falernum does not count', () => {
  expect(flavors('rum-swizzle')).not.toContain('spicy');
});

test('mint counts even though leaves have no volume', () => {
  expect(flavors('mojito')).toContain('herbal');
});

test('the tags do not depend on how many drinks the recipe makes', () => {
  const d = freshSeed();
  const recipe = find(d.recipes, 'negroni');
  const batch = { ...recipe, servings: 12, ingredients: scaleRecipe(recipe, 12) };
  expect(flavorsOf(batch, d.ingredients)).toEqual(flavorsOf(recipe, d.ingredients));
});

test('a flavor typed on the recipe is added, and other tags are ignored', () => {
  const d = freshSeed();
  const recipe = { ...find(d.recipes, 'daiquiri'), tags: ['Floral', 'party'] };
  expect(flavorsOf(recipe, d.ingredients)).toEqual(['sour', 'floral']);
});

test('every seed recipe gets at least one tag', () => {
  const d = freshSeed();
  expect(d.recipes.filter((r) => flavorsOf(r, d.ingredients).length === 0).map((r) => r.id)).toEqual([]);
});

describe('finding by flavor', () => {
  const ids = (list: Flavor[], search = '') => {
    const d = freshSeed();
    return filterRecipes(d, matchAll(d), { ...NO_FILTERS, flavors: list }, search).map((r) => r.id);
  };
  test('two flavors mean both', () => {
    const both = ids(['sour', 'spicy']);
    expect(both).toContain('fire-margarita');
    expect(both).not.toContain('daiquiri');
    expect(both).not.toContain('moscow-mule');
  });
  test('search understands flavors', () => expect(ids([], 'floral')).toContain('elderflower-spritz'));
});
