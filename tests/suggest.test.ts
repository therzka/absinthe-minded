import { describe, expect, test } from 'vitest';
import { baseSpiritsOf, groupByMatch } from '../src/domain/filters';
import { matchAll } from '../src/domain/matching';
import { suggestionOrder } from '../src/domain/suggest';
import { freshSeed } from './seed';

function suggest(day = '2026-12-24') {
  const d = freshSeed();
  const matches = matchAll(d);
  const { ready, swap } = groupByMatch(d.recipes, matches);
  return { d, matches, pool: [...ready, ...swap], order: suggestionOrder([...ready, ...swap], d.ingredients, matches, day) };
}
const ids = (day: string) => suggest(day).order.map((r) => r.id);

describe('suggested drinks', () => {
  test('stay the same all day', () => expect(ids('2026-12-24')).toEqual(ids('2026-12-24')));

  test('change from day to day', () => {
    const firsts = ['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28'].map((day) => ids(day)[0]);
    expect(new Set(firsts).size).toBeGreaterThan(1);
  });

  test('offer every drink once before repeating', () => {
    const { pool, order } = suggest();
    expect(order.map((r) => r.id).sort()).toEqual(pool.map((r) => r.id).sort());
  });

  test('start with drinks that rely on nothing uncertain, and leave untested ones until last', () => {
    const { matches, order } = suggest();
    const rank = order.map((r) => r.testStatus === 'untested' ? 2 : matches.get(r.id)!.lines.some((l) => l.unconfirmed) ? 1 : 0);
    expect(rank).toEqual([...rank].sort((a, b) => a - b));
  });

  test('the next one has a different base spirit whenever there is one to offer', () => {
    const { d, matches, order } = suggest();
    const certain = order.filter((r) => r.testStatus !== 'untested' && !matches.get(r.id)!.lines.some((l) => l.unconfirmed));
    const spirits = certain.map((r) => baseSpiritsOf(r, d.ingredients));
    for (let i = 1; i < certain.length; i++) {
      const previous = spirits[i - 1]!;
      const differs = (list: string[]) => !list.some((s) => previous.includes(s));
      if (spirits.slice(i).some(differs)) expect(differs(spirits[i]!)).toBe(true);
    }
  });
});
