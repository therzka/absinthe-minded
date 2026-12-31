import { useId, type ReactNode } from 'react';
import type { Ingredient, Recipe } from '../domain/schema';
import { drawnMl, liquidColor } from './liquids';

/** All shapes share a 120 by 160 canvas and stand on the same line. */
interface GlassShape {
  outline: string;
  top: number;
  bottom: number;
  /** Where a garnish sits on the rim. */
  rim: [number, number];
  extra?: string;
}

const SHAPES = {
  rocks: {
    outline: 'M20 54 H100 L93 145 Q92 152 85 152 H35 Q28 152 27 145 Z', top: 72, bottom: 150, rim: [94, 54],
  },
  coupe: {
    outline: 'M12 40 H108 Q106 90 60 92 Q14 90 12 40 Z', top: 50, bottom: 91, rim: [98, 40],
    extra: 'M60 92 V151 M36 152 H84',
  },
  highball: {
    outline: 'M32 16 H88 L83 146 Q82.500 152 76 152 H44 Q37.500 152 37 146 Z', top: 34, bottom: 150, rim: [84, 16],
  },
  flute: {
    outline: 'M44 12 H76 Q83 66 73 92 Q67 102 60 102 Q53 102 47 92 Q37 66 44 12 Z', top: 26, bottom: 101, rim: [73, 12],
    extra: 'M60 102 V151 M42 152 H78',
  },
  shot: {
    outline: 'M36 82 H84 L78 146 Q77.500 152 72 152 H48 Q42.500 152 42 146 Z', top: 94, bottom: 150, rim: [80, 82],
  },
  mug: {
    outline: 'M20 58 H86 V138 Q86 152 72 152 H34 Q20 152 20 138 Z', top: 72, bottom: 150, rim: [76, 58],
    extra: 'M86 76 H96 Q108 76 108 90 V110 Q108 124 96 124 H86',
  },
} satisfies Record<string, GlassShape>;
type ShapeName = keyof typeof SHAPES;

const FIZZY = new Set(['sparkling-wine', 'soda-water', 'tonic', 'ginger-beer', 'grapefruit-soda', 'cola']);
const HOT = new Set(['hot-coffee', 'hot-chocolate']);

/** Uses the recipe's glass when it names one. Otherwise draws whatever suits the method. It is only a picture. */
function shapeFor(recipe: Recipe): ShapeName {
  if (recipe.glass && recipe.glass in SHAPES) return recipe.glass as ShapeName;
  const uses = (set: Set<string>) => recipe.ingredients.some((l) => set.has(l.ingredientId));
  if (uses(HOT)) return 'mug';
  if (uses(FIZZY)) return 'highball';
  if (/strain/i.test(recipe.instructions) && !/\bice\b|rinsed/i.test(recipe.instructions)) return 'coupe';
  return 'rocks';
}

function garnishFor(text: string, [x, y]: readonly [number, number]): ReactNode {
  if (/slice/i.test(text)) {
    return (
      <g transform={`translate(${x} ${y})`}>
        <circle r="17" fill="#f59a24" />
        <circle r="12.500" fill="#ffd08a" />
        <path d="M0 -12 V12 M-10.500 -6 L10.500 6 M-10.500 6 L10.500 -6" stroke="#f59a24" strokeWidth="2.500" />
      </g>
    );
  }
  if (/peel/i.test(text)) {
    const [skin, pith] = /orange/i.test(text) ? ['#f08a1c', '#ffd9a0'] : ['#f2cf2e', '#fff3b8'];
    return (
      // A loose twist leaning on the rim, half in the glass and half out, with the pale inside showing where it turns back.
      <g transform={`translate(${60 + (x - 60) * 0.62} ${Math.max(y, 18)}) rotate(32) scale(${Math.min(1.1, (x - 60) / 17)}) translate(-5 -3)`}>
        <path d="M20 -8 C20 -20 2 -18 -8 -28 C-10 -20 -10 -18 -10 -14 C-8 -8 12 -10 20 -2 Z M20 3 C20 -4 -10 2 -10 12 V22 C-8 14 20 12 20 4 Z" fill={pith} />
        <path d="M-10 -18 C-10 -6 20 -14 20 -6 V6 C20 0 -10 8 -10 -6 Z M-10 11 C-10 24 12 18 22 34 C8 32 -10 36 -10 23 Z" fill={skin} />
      </g>
    );
  }
  if (/mint|rosemary/i.test(text)) {
    return (
      <g transform={`translate(${x - 8} ${y + 2})`} fill="#4fae4a">
        <path d="M0 6 Q-22 -2 -18 -24 Q2 -18 0 6 Z" />
        <path d="M0 6 Q22 0 22 -20 Q2 -18 0 6 Z" fill="#3c933b" />
        <path d="M0 4 Q-10 -20 4 -36 Q14 -18 0 4 Z" fill="#74c964" />
      </g>
    );
  }
  if (/cherry/i.test(text)) {
    return (
      <g transform={`translate(${x - 22} ${y + 10})`}>
        <path d="M0 -6 Q4 -26 20 -32" fill="none" stroke="#7d3a22" strokeWidth="3" strokeLinecap="round" />
        <circle r="10" fill="#b3122e" />
        <circle cx="-3" cy="-3.500" r="2.500" fill="#ff9aa8" />
      </g>
    );
  }
  return null;
}

/** The drink in its glass. Each liquid is drawn in its real proportion, with the first ingredient at the bottom. */
export function Glass({ recipe, ingredients, large = false }: { recipe: Recipe; ingredients: Map<string, Ingredient>; large?: boolean }) {
  const clip = useId();
  const name = shapeFor(recipe);
  const shape: GlassShape = SHAPES[name];
  const height = shape.bottom - shape.top;
  const pours = recipe.ingredients
    .map((l) => ({ id: l.ingredientId, ml: drawnMl(l.amount, l.unit) }))
    .filter((p) => p.ml > 0);
  const total = pours.reduce((sum, p) => sum + p.ml, 0) || 1;
  const garnish = recipe.garnish ?? '';
  const tucked = /peel/i.test(garnish) && !/slice/i.test(garnish);
  const iced = name !== 'flute' && name !== 'shot' && /\bice\b/i.test(recipe.instructions);
  const fizzy = pours.some((p) => FIZZY.has(p.id));

  // Short glasses leave the top of the canvas empty. A large picture crops that, keeping room for a garnish.
  const crop = large ? Math.max(0, shape.rim[1] - 36) : 0;

  let y = shape.bottom;
  return (
    <svg className={`glass glass-${name}`} viewBox={`0 ${crop} 120 ${160 - crop}`} aria-hidden="true">
      <clipPath id={clip}><path d={shape.outline} /></clipPath>
      <g clipPath={`url(#${clip})`}>
        <rect className="glass-body" width="120" height="160" />
        <g className="glass-liquid">
          {pours.map((pour, i) => {
            const h = (pour.ml / total) * height;
            y -= h;
            return <rect key={i} x="0" y={y} width="120" height={h + 0.4} fill={liquidColor(ingredients.get(pour.id))} />;
          })}
        </g>
        {iced && (
          <g className="glass-ice">
            <rect x="38" y={shape.top - 9} width="25" height="25" rx="4" transform={`rotate(-14 50 ${shape.top + 3})`} />
            <rect x="60" y={shape.top + 1} width="23" height="23" rx="4" transform={`rotate(17 71 ${shape.top + 12})`} />
          </g>
        )}
        {fizzy && (
          <g className="glass-bubbles">
            <circle cx="52" cy={shape.bottom - 14} r="2.500" /><circle cx="66" cy={shape.bottom - 26} r="3" />
            <circle cx="56" cy={shape.bottom - 42} r="2" /><circle cx="68" cy={shape.bottom - 54} r="2.500" />
          </g>
        )}
      </g>
      {/whipped cream/i.test(garnish) && (
        <path d="M24 60 Q22 44 38 46 Q42 30 56 36 Q70 30 72 46 Q86 46 82 60 Z" fill="#fff4e8" />
      )}
      {/* The rim runs in front of a peel, so it looks like it is in the glass. */}
      {tucked && garnishFor(garnish, shape.rim)}
      <path className="glass-line" d={shape.outline} />
      {shape.extra && <path className="glass-line" d={shape.extra} />}
      {/salt|sugar/i.test(garnish) && (
        <path className="glass-rim" d={`M${120 - shape.rim[0]} ${shape.rim[1]} H${shape.rim[0]}`} />
      )}
      {!tucked && garnishFor(garnish, shape.rim)}
    </svg>
  );
}
