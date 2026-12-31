import type { Ingredient, Unit } from '../domain/schema';

/** Roughly what each ingredient looks like in the glass. Decoration only: nothing depends on it. */
const COLORS: Record<string, string> = {
  vodka: '#dbe7e6', gin: '#d3e6e3', cachaca: '#e3e6cd',
  tequila: '#e9dfb4', 'tequila-silver': '#dfe6d6', 'tequila-reposado': '#e8c983', 'tequila-anejo': '#cf9147',
  'mezcal-chili': '#e9a463',
  rum: '#c98a3f', 'rum-white': '#e6e5d3', 'rum-aged': '#c57f35', 'rum-black': '#4d2417',
  whiskey: '#b9682a', 'whiskey-rye': '#b25f27', 'whiskey-bourbon': '#c06d28', 'whisky-scotch': '#d0923f',
  absinthe: '#b5d65a',
  vermouth: '#b98a63', 'vermouth-sweet': '#8c2f26', 'vermouth-dry': '#e8e2a9',
  campari: '#e0282e', 'amaro-montenegro': '#a8481f', 'triple-sec': '#f1e6c2', 'grand-marnier': '#d9822b',
  'melon-liqueur': '#54c13d', 'elderflower-liqueur': '#ecdf95', 'coffee-liqueur': '#381d14',
  sambuca: '#e4ebe8', 'irish-cream': '#cfab86', 'rhino-cream': '#d8b896', falernum: '#e6d58c',
  'sparkling-wine': '#f0dc8f',
  'bitters-angostura': '#7a2415', 'bitters-orange': '#c96a22', 'bitters-chocolate': '#43241a',
  'bitters-aromatic': '#7a2f1c', 'tincture-fire': '#d8401f',
  'simple-syrup': '#ecebdc', 'honey-syrup': '#e6a93a', grenadine: '#b81237',
  orgeat: '#efe6d2',
  'lime-juice': '#cfe08a', 'lemon-juice': '#f3e67a', 'orange-juice': '#f59a24', 'pineapple-juice': '#f5cf4a',
  'cranberry-juice': '#c31f3f', 'grapefruit-juice': '#f28d78',
  'soda-water': '#cfe3e6', tonic: '#cde4ec', 'ginger-beer': '#ead9a4', 'grapefruit-soda': '#f5b3a0',
  espresso: '#2e1710', 'hot-coffee': '#3a2014', 'hot-chocolate': '#6a3a25', water: '#c3dde3',
  'vodka-vanilla': '#e6e3cf', mezcal: '#dfe3d3', 'rum-overproof': '#b5722c', 'whiskey-irish': '#cb8a3a',
  'whisky-islay': '#d8a552', cognac: '#a9541f', pisco: '#e4e7d6',
  'sherry-fino': '#e9dca0', 'lillet-blanc': '#ecdc9a', aperol: '#f2571f', 'amaro-nonino': '#a5521f',
  amaretto: '#a85a24', maraschino: '#e6e9e4', 'chartreuse-green': '#a9c23f', 'chartreuse-yellow': '#e3cf3c',
  'creme-de-violette': '#6b4fa0', 'creme-de-mure': '#4a1030', benedictine: '#c98f35', 'passion-fruit-liqueur': '#f08a2c',
  'bitters-peychauds': '#c2203a',
  'raspberry-syrup': '#c41e4a', 'cinnamon-syrup': '#b06a35', 'passion-fruit-syrup': '#eea02a', honey: '#dd9a26',
  'tomato-juice': '#c43a22', 'peach-puree': '#f6c79a', 'passion-fruit-puree': '#efa628',
  cola: '#3b1a12', 'cream-of-coconut': '#f5f1e6',
  'olive-brine': '#c3c582', 'egg-white': '#f4efe0', worcestershire: '#3d2015', 'vanilla-sugar': '#efe8d6',
  cream: '#f6efdf', 'whole-milk': '#f3f0e6', 'drinking-chocolate': '#5b3020',
};

const BY_CATEGORY: Record<Ingredient['category'], string> = {
  spirit: '#d9c79a', liqueur: '#d98e5a', 'fortified-wine': '#a4553d', wine: '#ecd992', bitters: '#7a2f1c',
  syrup: '#e9d9b0', juice: '#f0c75a', mixer: '#cfe0e2', dairy: '#f3ecdc', pantry: '#cfd6c4',
};

export const hasOwnColor = (ingredientId: string) => ingredientId in COLORS;

export function liquidColor(ingredient: Ingredient | undefined): string {
  if (!ingredient) return BY_CATEGORY.pantry;
  return COLORS[ingredient.id] ?? BY_CATEGORY[ingredient.category];
}

const ML: Partial<Record<Unit, number>> = { oz: 30, tsp: 5, cup: 240, dash: 1, drop: 0.05 };

/** Volume for drawing. Zero for things that do not fill a glass, such as mint leaves. */
export function drawnMl(amount: number, unit: Unit): number {
  return amount * (ML[unit] ?? 0);
}
