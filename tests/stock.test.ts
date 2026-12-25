import { expect, test } from 'vitest';
import { newId, searchStock, stockItems } from '../src/domain/stock';
import { find, freshSeed } from './seed';

const names = (query: string, d = freshSeed()) => searchStock(stockItems(d), query).map((i) => i.name);

test('lists every bottle and every pantry item once', () => {
  const items = stockItems(freshSeed());
  expect(items).toHaveLength(39 + 36);
  expect(new Set(items.map((i) => `${i.kind}-${i.id}`)).size).toBe(75);
});

test('a finished bottle is out, and an unanswered pantry item is unknown', () => {
  const d = freshSeed();
  find(d.bottles, 'midori').status = 'finished';
  const items = stockItems(d);
  expect(items.find((i) => i.id === 'midori')?.status).toBe('out');
  expect(items.find((i) => i.id === 'lime-juice')?.status).toBe('unknown');
});

test('finds a bottle by name, by what it is, and by alias', () => {
  expect(names('milagro')).toEqual(['Milagro Añejo', 'Milagro Silver']);
  expect(names('bourbon')).toContain('Maker’s Mark');
  expect(names('blanco')).toContain('Milagro Silver');
});

test('finds pantry items, ignoring accents and apostrophes', () => {
  expect(names('cointreau')).toEqual(['Triple sec']);
  expect(names("maker's")).toEqual(['Maker’s Mark']);
});

test('marks bottles nobody has confirmed', () => {
  expect(stockItems(freshSeed()).find((i) => i.id === 'bulleit')?.unconfirmed).toBe(true);
});

test('knows which part of the bar an item belongs to', () => {
  const items = stockItems(freshSeed());
  expect(items.find((i) => i.id === 'midori')?.category).toBe('liqueur');
  expect(items.find((i) => i.id === 'lime-juice')?.category).toBe('juice');
});

test('new ids are readable, and never reuse one that is taken', () => {
  expect(newId('Añejo Tequila!', [])).toBe('anejo-tequila');
  expect(newId('Midori', ['midori', 'midori-2'])).toBe('midori-3');
  expect(newId('???', [])).toBe('item');
});
