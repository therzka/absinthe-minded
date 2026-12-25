import type { Unit } from './schema';

export type VolumeSystem = 'oz' | 'ml';

const ML_PER_OZ = 30;
const TBSP_PER_CUP = 16;

const FRACTIONS: [number, string][] = [
  [1 / 8, '⅛'], [1 / 4, '¼'], [1 / 3, '⅓'], [3 / 8, '⅜'],
  [1 / 2, '½'], [5 / 8, '⅝'], [2 / 3, '⅔'], [3 / 4, '¾'], [7 / 8, '⅞'],
];

const PLURALS: Partial<Record<Unit, string>> = {
  cup: 'cups', dash: 'dashes', drop: 'drops', pinch: 'pinches', rinse: 'rinses', leaf: 'leaves',
};

/** Uses a fraction when one is close enough to be true, and a decimal when none is. */
function formatNumber(value: number): string {
  const nearest = Math.round(value);
  if (nearest > 0 && Math.abs(value - nearest) < 0.01) return String(nearest);
  const whole = Math.floor(value);
  const fraction = FRACTIONS.find(([size]) => Math.abs(value - whole - size) < 0.01);
  if (fraction) return `${whole || ''}${fraction[1]}`;
  return String(Number(value.toFixed(2)));
}

export function formatAmount(amount: number, unit: Unit, system: VolumeSystem): string {
  if (unit === 'piece') return formatNumber(amount);
  if (unit === 'oz' && system === 'ml') return `${Math.round(amount * ML_PER_OZ * 2) / 2} ml`;
  if (unit === 'cup' && amount < 1 / 4) return `${formatNumber(amount * TBSP_PER_CUP)} tbsp`;
  const label = amount > 1 ? (PLURALS[unit] ?? unit) : unit;
  return `${formatNumber(amount)} ${label}`;
}
