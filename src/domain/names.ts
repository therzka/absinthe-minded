import type { BarFile } from './schema';

/** Names in bar-data.json that carry a remark that should not show on screen. The file, and copies already saved, keep theirs. */
const PLAIN_NAMES: Record<string, string> = {
  'Tito’s Handmade Vodka (open)': 'Tito’s Handmade Vodka',
  'Tito’s Handmade Vodka (second bottle)': 'Tito’s Handmade Vodka',
  'Reposado tequila (brand unknown)': 'Reposado tequila',
  'Bacardi (aged)': 'Bacardi',
  'Campari (second bottle)': 'Campari',
  'Vermouth (style unknown)': 'Vermouth',
  'Aromatic bitters (Scrappy’s)': 'Aromatic bitters',
};

const plain = <T extends { name: string }>(item: T): T => ({ ...item, name: PLAIN_NAMES[item.name] ?? item.name });

/** Only these exact names change, so a name someone types themselves is always shown as typed. */
export function withPlainNames(data: BarFile): BarFile {
  return { ...data, bottles: data.bottles.map(plain), ingredients: data.ingredients.map(plain) };
}
