import { describe, expect, test } from 'vitest';
import { parseBarFile } from '../src/domain/schema';
import { find, freshSeed, rawSeed } from './seed';

function errorsFor(edit: (data: ReturnType<typeof freshSeed>) => void): string[] {
  const data = freshSeed();
  edit(data);
  const result = parseBarFile(data);
  return result.ok ? [] : result.errors;
}

describe('the seed file', () => {
  test('is valid, with every reference pointing at a real record', () => {
    expect(parseBarFile(rawSeed).ok).toBe(true);
  });

  test('holds the documented number of records', () => {
    const d = freshSeed();
    expect([
      d.ingredients.length, d.bottles.length, d.pantry.length,
      d.recipes.length, d.substitutions.length, d.collections.length,
    ]).toEqual([66, 38, 35, 78, 4, 3]);
  });

  test('gets empty favorites and make log tables, which it does not carry', () => {
    const d = freshSeed();
    expect(d.recipeUserData).toEqual([]);
    expect(d.makeLog).toEqual([]);
  });
});

describe('import rejects a reference to a record that does not exist', () => {
  type Edit = Parameters<typeof errorsFor>[0];
  const cases: [string, Edit][] = [
    ['ingredient parent', (d) => { d.ingredients[0]!.parentId = 'nope'; }],
    ['bottle ingredient', (d) => { d.bottles[0]!.ingredientId = 'nope'; }],
    ['pantry ingredient', (d) => { d.pantry[0]!.ingredientId = 'nope'; }],
    ['recipe ingredient', (d) => { d.recipes[0]!.ingredients[0]!.ingredientId = 'nope'; }],
    ['preferred bottle', (d) => { d.recipes[0]!.ingredients[0]!.preferredBottleIds = ['nope']; }],
    ['alternative ingredient', (d) => { d.recipes[0]!.ingredients[0]!.alternativeIngredientIds = ['nope']; }],
    ['substitution ingredient', (d) => { d.substitutions[0]!.ingredientId = 'nope'; }],
    ['substitution substitute', (d) => { d.substitutions[0]!.substituteId = 'nope'; }],
    ['substitution recipe', (d) => { d.substitutions[0]!.recipeIds = ['nope']; }],
    ['collection recipe', (d) => { d.collections[0]!.recipeIds = ['nope']; }],
    ['favorite recipe', (d) => {
      d.recipeUserData = [{ recipeId: 'nope', favorite: true, rating: null, personalNotes: '' }];
    }],
  ];
  test.each(cases)('%s', (_name, edit) => {
    expect(errorsFor(edit).join('\n')).toContain('nope');
  });
});

describe('import also rejects', () => {
  test('two records with the same id', () => {
    expect(errorsFor((d) => { d.bottles.push({ ...d.bottles[0]! }); }).join()).toContain('campari-1');
  });

  test('ingredients that are their own ancestor', () => {
    expect(errorsFor((d) => { find(d.ingredients, 'rum').parentId = 'rum-aged'; })).not.toEqual([]);
  });

  test('a fill level above 100', () => {
    expect(errorsFor((d) => { d.bottles[0]!.fillPercent = 101; })).not.toEqual([]);
  });

  test('something that is not bar data at all', () => {
    expect(parseBarFile('hello').ok).toBe(false);
  });
});

test('a make log entry survives its recipe being deleted', () => {
  expect(errorsFor((d) => {
    d.makeLog = [{
      id: 'log-1', recipeId: 'deleted-recipe', madeAt: '2026-12-31T23:00:00.000Z', servings: 2, notes: '',
    }];
  })).toEqual([]);
});
