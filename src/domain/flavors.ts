import type { Id, Ingredient, Recipe, Unit } from './schema';

export const FLAVORS = [
  'sweet', 'sour', 'bitter', 'spicy', 'floral', 'herbal', 'fruity', 'creamy',
  'smoky', 'nutty', 'coffee', 'chocolate', 'bubbly', 'strong',
] as const;
export type Flavor = (typeof FLAVORS)[number];

/** Noticeable at any amount. */
const ANY = 0;

/**
 * For each ingredient, the share of the drink at which each flavor becomes noticeable. Lime juice at 0.1 means
 * a drink that is a tenth lime tastes sour. Shares add up, so two half-noticeable sources count as one.
 * These are judgment calls, meant to be tuned by taste.
 */
const PROFILES: Record<Id, Partial<Record<Flavor, number>>> = {
  'mezcal-chili': { spicy: 0.05, smoky: 0.2 },
  absinthe: { herbal: ANY },
  vermouth: { herbal: 0.25 },
  'vermouth-sweet': { herbal: 0.25, sweet: 0.6 },
  'vermouth-dry': { herbal: 0.15 },
  campari: { bitter: 0.08, herbal: 0.3, sweet: 0.45 },
  'amaro-montenegro': { bitter: 0.3, herbal: 0.2, sweet: 0.35 },
  'triple-sec': { fruity: 0.2, sweet: 0.2 },
  'grand-marnier': { fruity: 0.2, sweet: 0.25 },
  'melon-liqueur': { fruity: 0.15, sweet: 0.2 },
  'elderflower-liqueur': { floral: 0.1, sweet: 0.25 },
  'coffee-liqueur': { coffee: 0.15, sweet: 0.15 },
  sambuca: { herbal: 0.2, sweet: 0.3 },
  'irish-cream': { creamy: 0.15, sweet: 0.3 },
  'rhino-cream': { creamy: 0.15, sweet: 0.3 },
  // Falernum is spiced, not hot, so it does not count as spicy.
  falernum: { sweet: 0.15 },
  'sparkling-wine': { bubbly: 0.2 },
  'bitters-angostura': { bitter: 0.1 },
  'bitters-chocolate': { chocolate: ANY },
  'tincture-fire': { spicy: ANY },
  'simple-syrup': { sweet: 0.12 },
  'honey-syrup': { sweet: 0.1 },
  grenadine: { sweet: 0.12, fruity: 0.1 },
  orgeat: { nutty: 0.08, sweet: 0.12 },
  'lime-juice': { sour: 0.1 },
  'lemon-juice': { sour: 0.1 },
  lime: { sour: 0.1 },
  'orange-juice': { fruity: 0.15, sweet: 0.5 },
  'pineapple-juice': { fruity: 0.15, sweet: 0.4 },
  'cranberry-juice': { fruity: 0.15, sweet: 0.5 },
  'grapefruit-juice': { fruity: 0.12, sour: 0.3, bitter: 0.25 },
  'soda-water': { bubbly: 0.2 },
  tonic: { bubbly: 0.2, bitter: 0.5 },
  'ginger-beer': { bubbly: 0.2, spicy: 0.4, sweet: 0.5 },
  'grapefruit-soda': { bubbly: 0.2, fruity: 0.3, sweet: 0.5 },
  espresso: { coffee: 0.1, bitter: 0.4 },
  'hot-coffee': { coffee: 0.1 },
  'hot-chocolate': { chocolate: 0.1, sweet: 0.4 },
  'drinking-chocolate': { chocolate: ANY },
  aperol: { bitter: 0.3, fruity: 0.3, sweet: 0.4 },
  'amaro-nonino': { bitter: 0.25, herbal: 0.25, sweet: 0.4 },
  amaretto: { nutty: 0.15, sweet: 0.2 },
  maraschino: { fruity: 0.2, sweet: 0.25 },
  'chartreuse-green': { herbal: 0.1, sweet: 0.35 },
  'chartreuse-yellow': { herbal: 0.1, sweet: 0.25 },
  'creme-de-violette': { floral: 0.05, sweet: 0.2 },
  'creme-de-mure': { fruity: 0.1, sweet: 0.15 },
  benedictine: { herbal: 0.05, sweet: 0.25 },
  'passion-fruit-liqueur': { fruity: 0.15, sweet: 0.2 },
  'lillet-blanc': { floral: 0.2, fruity: 0.3 },
  'sherry-fino': { nutty: 0.3 },
  'whisky-islay': { smoky: 0.05 },
  mezcal: { smoky: 0.2 },
  'raspberry-syrup': { fruity: 0.1, sweet: 0.12 },
  'cinnamon-syrup': { sweet: 0.12 },
  'passion-fruit-syrup': { fruity: 0.1, sweet: 0.12 },
  honey: { sweet: 0.08 },
  'vanilla-sugar': { sweet: 0.08 },
  'peach-puree': { fruity: 0.15, sweet: 0.4 },
  'passion-fruit-puree': { fruity: 0.12, sour: 0.4 },
  cola: { bubbly: 0.2, sweet: 0.4 },
  'cream-of-coconut': { creamy: 0.15, sweet: 0.12 },
  basil: { herbal: ANY },
  ginger: { spicy: ANY },
  cream: { creamy: 0.15 },
  mint: { herbal: ANY },
  sugar: { sweet: 0.08 },
  'sugar-cube': { sweet: 0.08 },
};

const ML: Record<Unit, number> = {
  oz: 30, tsp: 5, cup: 240, dash: 1, drop: 0.05, pinch: 0, rinse: 0, leaf: 0, piece: 0,
};
/** Whole things that do put liquid or sugar in the glass. */
const ML_PER_PIECE: Record<Id, number> = { lime: 30, 'sugar-cube': 4 };

/** Sour hides sweetness, and so does bitterness, though less. */
const SOUR_OFFSET = 0.7;
const BITTER_OFFSET = 0.5;

const ALCOHOL = new Set<Ingredient['category']>(['spirit', 'liqueur', 'fortified-wine', 'bitters']);
const STRONG_MAX_MIXER = 0.12;
const STRONG_MIN_SPIRIT = 0.3;

const isFlavor = (tag: string): tag is Flavor => (FLAVORS as readonly string[]).includes(tag);

/** Flavors worked out from the ingredients and amounts, plus any flavor typed into the recipe's own tags. */
export function flavorsOf(recipe: Recipe, ingredients: Ingredient[]): Flavor[] {
  const categoryOf = new Map(ingredients.map((i) => [i.id, i.category]));
  const pours = recipe.ingredients.map(({ ingredientId, amount, unit }) => ({
    id: ingredientId,
    ml: amount * (unit === 'piece' ? (ML_PER_PIECE[ingredientId] ?? 0) : ML[unit]),
  }));
  const total = pours.reduce((sum, p) => sum + p.ml, 0) || 1;

  const scores = new Map<Flavor, number>();
  for (const { id, ml } of pours) {
    for (const [flavor, share] of Object.entries(PROFILES[id] ?? {}) as [Flavor, number][]) {
      const score = share === ANY ? 1 : ml / total / share;
      scores.set(flavor, (scores.get(flavor) ?? 0) + score);
    }
  }
  const score = (flavor: Flavor) => scores.get(flavor) ?? 0;
  scores.set('sweet', score('sweet') - score('sour') * SOUR_OFFSET - score('bitter') * BITTER_OFFSET);

  const shareOf = (test: (category: Ingredient['category'] | undefined) => boolean) =>
    pours.filter((p) => test(categoryOf.get(p.id))).reduce((sum, p) => sum + p.ml, 0) / total;
  const mixer = shareOf((c) => !c || !ALCOHOL.has(c));
  // Cream softens a drink, even when it comes from a liqueur.
  const softened = score('creamy') >= 1;
  if (!softened && mixer <= STRONG_MAX_MIXER && shareOf((c) => c === 'spirit') >= STRONG_MIN_SPIRIT) scores.set('strong', 1);

  const typed = new Set(recipe.tags.map((t) => t.toLowerCase()).filter(isFlavor));
  return FLAVORS.filter((flavor) => typed.has(flavor) || score(flavor) >= 0.999);
}
