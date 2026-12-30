import type { Flavor } from '../domain/flavors';
import type { AllergenReport } from '../domain/allergens';
import type { Allergen, Ingredient, Recipe } from '../domain/schema';

export const FLAVOR_LABEL: Record<Flavor, string> = {
  sweet: 'Sweet', sour: 'Sour', bitter: 'Bitter', spicy: 'Spicy', floral: 'Floral', herbal: 'Herbal',
  fruity: 'Fruity', creamy: 'Creamy', smoky: 'Smoky', nutty: 'Nutty', coffee: 'Coffee', chocolate: 'Chocolate',
  bubbly: 'Bubbly', strong: 'Strong',
};

export const METHOD_LABEL: Record<Recipe['method'], string> = {
  shake: 'Shake', stir: 'Stir', build: 'Build', layer: 'Layer',
  muddle: 'Muddle', swizzle: 'Swizzle', drip: 'Drip', clarify: 'Clarify',
};

/** In the order the shelves are listed. */
export const CATEGORY_LABEL: Record<Ingredient['category'], string> = {
  spirit: 'Spirits', liqueur: 'Liqueurs', 'fortified-wine': 'Vermouth and fortified wine', wine: 'Wine', bitters: 'Bitters',
  juice: 'Juices', syrup: 'Syrups', mixer: 'Mixers', dairy: 'Dairy', pantry: 'Pantry',
};

const ALLERGEN_LABEL: Record<Allergen, string> = { 'tree-nuts': 'tree nuts', dairy: 'dairy' };
const allergenList = (list: Allergen[]) => list.map((a) => ALLERGEN_LABEL[a]).join(' and ');

/** "Contains dairy. May contain tree nuts." Empty when there is nothing to say. */
export function allergenText({ contains, mayContain }: AllergenReport): string {
  return [
    contains.length > 0 && `Contains ${allergenList(contains)}.`,
    mayContain.length > 0 && `May contain ${allergenList(mayContain)}.`,
  ].filter(Boolean).join(' ');
}
