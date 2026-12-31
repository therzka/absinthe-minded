import { describe, expect, test } from 'vitest';
import { matchAll, matchRecipe, usesUseFirstBottle, type MatchStatus } from '../src/domain/matching';
import type { BarFile } from '../src/domain/schema';
import { find, freshSeed } from './seed';

type Edit = (data: BarFile) => void;

function seedWith(edit: Edit = () => {}): BarFile {
  const data = freshSeed();
  edit(data);
  return data;
}

function counts(data: BarFile): number[] {
  const tally: Record<MatchStatus, number> = { ready: 0, swap: 0, check: 0, missing: 0 };
  for (const match of matchAll(data).values()) tally[match.status]++;
  return [tally.ready, tally.swap, tally.check, tally.missing];
}

const match = (data: BarFile, recipeId: string) => matchRecipe(find(data.recipes, recipeId), data);
const line = (data: BarFile, recipeId: string, ingredientId: string) =>
  match(data, recipeId).lines.find((l) => l.ingredientId === ingredientId)!;

const finish = (...ids: string[]): Edit => (d) => {
  for (const id of ids) find(d.bottles, id).status = 'finished';
};
const stockPantry: Edit = (d) => { for (const p of d.pantry) p.status = 'have'; };
const setPantry = (d: BarFile, id: string, status: 'have' | 'out' | 'unknown') => {
  d.pantry.find((p) => p.ingredientId === id)!.status = status;
};

describe('acceptance counts [ready, swap, check, missing]', () => {
  const scenarios: [string, Edit, number[]][] = [
    ['seed as is', () => {}, [19, 2, 57, 0]],
    ['whole pantry on hand', stockPantry, [78, 0, 0, 0]],
    ['whole pantry but triple sec', (d) => { stockPantry(d); setPantry(d, 'triple-sec', 'out'); }, [69, 9, 0, 0]],
    ['Midori finished', finish('midori'), [18, 1, 53, 6]],
    ['first Campari finished', finish('campari-1'), [19, 2, 57, 0]],
    ['both Tito’s finished', finish('titos-1', 'titos-2'), [17, 2, 50, 9]],
    ['rye finished', finish('wild-turkey-101-rye'), [14, 7, 57, 0]],
    ['sweet vermouth finished', finish('martini-rossi-rosso'), [12, 2, 55, 9]],
    ['sweet vermouth finished, Grassotti turns out sweet', (d) => {
      finish('martini-rossi-rosso')(d);
      find(d.bottles, 'grassotti-vermouth').ingredientId = 'vermouth-sweet';
    }, [19, 2, 57, 0]],
  ];
  test.each(scenarios)('%s', (_name, edit, expected) => {
    expect(counts(seedWith(edit))).toEqual(expected);
  });
});

describe('ingredient hierarchy', () => {
  test('a silver tequila satisfies a recipe asking for any tequila', () => {
    const d = seedWith(finish('reposado', 'don-ramon-reposado', 'milagro-anejo'));
    expect(line(d, 'margarita', 'tequila').status).toBe('ready');
  });

  test('a silver tequila does not satisfy a recipe asking for reposado', () => {
    const d = seedWith(finish('reposado', 'don-ramon-reposado'));
    expect(line(d, 'rosita', 'tequila-reposado').status).toBe('missing');
  });

  test('a flavored spirit does not satisfy its plain kind', () => {
    const d = seedWith((data) => {
      finish('bombay-sapphire', 'freeland-forest-gin')(data);
      data.ingredients.push({ ...find(data.ingredients, 'gin'), id: 'gin-flavored', name: 'Flavored gin' });
      data.bottles.push({ ...find(data.bottles, 'midori'), id: 'flavored', ingredientId: 'gin-flavored' });
    });
    expect(line(d, 'negroni', 'gin').status).toBe('missing');
  });

  test('a bottle kept out of mixing satisfies nothing', () => {
    const d = seedWith(finish('mount-gay-eclipse', 'rl-seales-12', 'bacardi-aged', 'plantation-3-stars'));
    expect(line(d, 'jungle-bird', 'rum-aged').status).toBe('missing');
  });
});

describe('line results', () => {
  test('the two swap recipes in the seed are Jasmine and Japanese Slipper', () => {
    const swaps = [...matchAll(freshSeed())].filter(([, m]) => m.status === 'swap').map(([id]) => id);
    expect(swaps.sort()).toEqual(['japanese-slipper', 'jasmine']);
  });

  test('a swap names what stands in for the missing ingredient', () => {
    const l = line(freshSeed(), 'jasmine', 'triple-sec');
    expect(l.status).toBe('swap');
    expect(l.usingIngredientId).toBe('grand-marnier');
    expect(l.substitution?.notes).toBe('Richer and sweeter.');
  });

  test('a swap limited to certain recipes does not apply to others', () => {
    const d = seedWith((s) => {
      setPantry(s, 'simple-syrup', 'out');
      setPantry(s, 'honey-syrup', 'have');
      s.substitutions.push({ ingredientId: 'simple-syrup', substituteId: 'honey-syrup', ratio: 1, recipeIds: ['daiquiri'], notes: null });
    });
    expect(line(d, 'daiquiri', 'simple-syrup').status).toBe('swap');
    expect(line(d, 'mojito', 'simple-syrup').status).toBe('missing');
  });

  test('an equally good alternative counts as ready, and is named', () => {
    const d = seedWith((s) => { setPantry(s, 'orange-juice', 'out'); setPantry(s, 'pineapple-juice', 'have'); });
    const l = line(d, 'melon-ball', 'orange-juice');
    expect(l.status).toBe('ready');
    expect(l.usingIngredientId).toBe('pineapple-juice');
  });

  test('an unknown pantry item is a check, and is named', () => {
    const l = line(freshSeed(), 'moscow-mule', 'ginger-beer');
    expect(l.status).toBe('check');
    expect(l.usingIngredientId).toBe('ginger-beer');
  });

  test('the recipe reports how many ingredients are missing', () => {
    const d = seedWith(finish('campari-1', 'campari-2', 'martini-rossi-rosso'));
    expect(match(d, 'negroni').missingCount).toBe(2);
  });
});

describe('unconfirmed bottles', () => {
  test('flags a line that only an unreviewed bottle satisfies', () => {
    expect(line(freshSeed(), 'rob-roy', 'whisky-scotch').unconfirmed).toBe(true);
  });

  test('does not flag a line when a confirmed bottle also satisfies it', () => {
    expect(line(freshSeed(), 'rosita', 'tequila-reposado').unconfirmed).toBe(false);
  });

  test('flags a swap that relies on an unreviewed bottle', () => {
    expect(line(freshSeed(), 'jasmine', 'triple-sec').unconfirmed).toBe(true);
  });

  test('does not flag pantry items, which have no bottle to confirm', () => {
    expect(line(freshSeed(), 'jasmine', 'lemon-juice').unconfirmed).toBe(false);
  });
});

test('48 seed recipes use a bottle to finish first', () => {
  const d = freshSeed();
  expect(d.recipes.filter((r) => usesUseFirstBottle(r, d.bottles))).toHaveLength(48);
});
