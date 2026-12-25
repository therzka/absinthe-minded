import type { Ingredient, Recipe } from '../domain/schema';
import { drawnMl, liquidColor } from './liquids';

const DARK_INK = '#260d19';
const LIGHT_INK = '#fff4e8';

type Triple = [number, number, number];
const toLinear = (hex: string): Triple => [1, 3, 5].map((i) => {
  const s = parseInt(hex.slice(i, i + 2), 16) / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}) as Triple;

/** WCAG contrast ratio, for text. */
export function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = toLinear(hex);
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

function toOklab(hex: string): Triple {
  const [r, g, b] = toLinear(hex);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** How different two colors look, in OKLab. Under about 0.1 they start to blend together. */
export function colorDistance(a: string, b: string): number {
  const [x, y] = [toOklab(a), toOklab(b)];
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
}

/** Below this, a color is close to gray and its hue hardly shows. */
const MIN_CHROMA = 0.04;
const SAME_FAMILY_DEGREES = 45;

/** Whether two colors belong to the same hue family, such as mustard and bourbon brown. */
function sameFamily(a: string, b: string): boolean {
  const [[, a1, b1], [, a2, b2]] = [toOklab(a), toOklab(b)];
  if (Math.hypot(a1, b1) < MIN_CHROMA || Math.hypot(a2, b2) < MIN_CHROMA) return false;
  const degrees = (Math.abs(Math.atan2(b1, a1) - Math.atan2(b2, a2)) * 180) / Math.PI;
  return Math.min(degrees, 360 - degrees) < SAME_FAMILY_DEGREES;
}

export interface DrinkColors {
  fill: string;
  /** Text and lines on the fill. */
  ink: string;
  /** Text on an ink-colored button. */
  onInk: string;
}

const onDark = (fill: string): DrinkColors => ({ fill, ink: LIGHT_INK, onInk: DARK_INK });
const onLight = (fill: string): DrinkColors => ({ fill, ink: DARK_INK, onInk: LIGHT_INK });

/** Poster colors a drink can stand in front of. */
export const BACKDROPS: DrinkColors[] = [
  onDark('#17706f'), // teal
  onDark('#1d5a41'), // bottle green
  onDark('#2c4fa3'), // cobalt
  onDark('#c22f2a'), // tomato
  onDark('#7a2a5e'), // plum
  onLight('#f49fb4'), // pink
  onLight('#f0b637'), // mustard
  onLight('#7fc0e6'), // sky
  onLight('#b9a3ec'), // lavender
  onLight('#ef7f52'), // tangerine
];

/** Smaller pours than this are too thin a stripe to worry about. */
const VISIBLE_SHARE = 0.05;
/** A backdrop this different from every liquid is good enough, so any of them may be chosen, for variety. */
const CLEARLY_DIFFERENT = 0.19;
/** Colors from one family need to be further apart, or the whole picture reads as a single color. */
const SAME_FAMILY_PENALTY = 0.6;

/** The backdrops that contrast with every liquid in the glass, or the single best one if none clearly does. */
function suitableBackdrops(recipe: Recipe, ingredients: Map<string, Ingredient>): DrinkColors[] {
  const pours = recipe.ingredients.map((l) => ({
    ml: drawnMl(l.amount, l.unit),
    color: liquidColor(ingredients.get(l.ingredientId)),
  }));
  const total = pours.reduce((sum, p) => sum + p.ml, 0) || 1;
  const visible = pours.filter((p) => p.ml / total >= VISIBLE_SHARE);

  const scored = BACKDROPS.map((backdrop) => ({
    backdrop,
    // Only as good as its worst match, since one hidden liquid spoils the drawing.
    distance: Math.min(1, ...visible.map((p) =>
      colorDistance(backdrop.fill, p.color) * (sameFamily(backdrop.fill, p.color) ? SAME_FAMILY_PENALTY : 1))),
  }));
  const best = Math.max(...scored.map((s) => s.distance));
  return scored.filter((s) => s.distance >= Math.min(best, CLEARLY_DIFFERENT)).map((s) => s.backdrop);
}

/** Gives every recipe a backdrop that suits it, spreading them evenly so no color takes over. */
export function assignBackdrops(recipes: Recipe[], ingredients: Map<string, Ingredient>): Map<string, DrinkColors> {
  const uses = new Map(BACKDROPS.map((b) => [b, 0]));
  const assigned = new Map<string, DrinkColors>();
  recipes
    .map((recipe) => ({ recipe, options: suitableBackdrops(recipe, ingredients) }))
    // Drinks with the fewest options choose first.
    .sort((a, b) => a.options.length - b.options.length)
    .forEach(({ recipe, options }) => {
      const pick = options.reduce((a, b) => (uses.get(b)! < uses.get(a)! ? b : a));
      uses.set(pick, uses.get(pick)! + 1);
      assigned.set(recipe.id, pick);
    });
  return assigned;
}
