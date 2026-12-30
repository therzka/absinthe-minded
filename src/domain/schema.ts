import { z } from 'zod';

const id = z.string().min(1);
const text = z.string().nullable();

export const unitSchema = z.enum(['oz', 'tsp', 'cup', 'dash', 'drop', 'pinch', 'rinse', 'leaf', 'piece']);
export const allergenSchema = z.enum(['tree-nuts', 'dairy']);

export const ingredientSchema = z.object({
  id,
  name: z.string().min(1),
  category: z.enum([
    'spirit', 'liqueur', 'fortified-wine', 'wine', 'bitters', 'syrup', 'juice', 'mixer', 'dairy', 'pantry',
  ]),
  parentId: id.nullable(),
  contains: z.array(allergenSchema),
  mayContain: z.array(allergenSchema),
  aliases: z.array(z.string()),
  note: text,
});

export const bottleSchema = z.object({
  id,
  name: z.string().min(1),
  brand: text,
  ingredientId: id,
  sizeMl: z.number().positive().nullable(),
  abv: z.number().min(0).max(100).nullable(),
  fillPercent: z.number().min(0).max(100).nullable(),
  fillSource: z.enum(['photo-estimate', 'measured', 'unknown']),
  status: z.enum(['in-stock', 'finished']),
  useFirst: z.boolean(),
  useInMixing: z.boolean(),
  identification: z.enum(['owner', 'label', 'guess']),
  needsReview: z.boolean(),
  reviewQuestion: text,
  notes: text,
  photo: text,
  addedOn: z.iso.date(),
});

export const pantryItemSchema = z.object({
  ingredientId: id,
  status: z.enum(['have', 'out', 'unknown']),
  onShoppingList: z.boolean(),
  notes: text,
});

export const recipeIngredientSchema = z.object({
  ingredientId: id,
  amount: z.number().positive(),
  unit: unitSchema,
  preferredBottleIds: z.array(id),
  alternativeIngredientIds: z.array(id),
  note: text,
});

export const recipeSchema = z.object({
  id,
  name: z.string().min(1),
  menuSection: z.string(),
  servings: z.number().positive(),
  ingredients: z.array(recipeIngredientSchema),
  method: z.enum(['shake', 'stir', 'build', 'layer', 'muddle', 'swizzle', 'drip', 'clarify']),
  // The seed uses flute, shot and highball. Any other glass is allowed too.
  glass: text,
  garnish: text,
  instructions: z.string(),
  origin: z.enum(['menu', 'chat', 'user']),
  testStatus: z.enum(['standard', 'untested', 'tested']),
  sourceUrl: z.url({ protocol: /^https?$/ }).nullable(),
  notes: text,
  tags: z.array(z.string()),
});

export const substitutionSchema = z.object({
  ingredientId: id,
  substituteId: id,
  ratio: z.number().positive(),
  recipeIds: z.array(id).nullable(),
  notes: text,
});

export const collectionSchema = z.object({ id, name: z.string().min(1), recipeIds: z.array(id) });

export const recipeUserDataSchema = z.object({
  recipeId: id,
  favorite: z.boolean(),
  rating: z.int().min(1).max(5).nullable(),
  personalNotes: z.string(),
});

export const makeLogEntrySchema = z.object({
  id,
  recipeId: id,
  madeAt: z.iso.datetime(),
  servings: z.number().positive(),
  notes: z.string(),
});

const shape = z.object({
  schemaVersion: z.literal(1),
  exportedAt: z.iso.date(),
  units: z.array(unitSchema),
  ingredients: z.array(ingredientSchema),
  bottles: z.array(bottleSchema),
  pantry: z.array(pantryItemSchema),
  recipes: z.array(recipeSchema),
  substitutions: z.array(substitutionSchema),
  collections: z.array(collectionSchema),
  // Only the app's own exports have these. The original bar-data.json does not.
  recipeUserData: z.array(recipeUserDataSchema).default([]),
  makeLog: z.array(makeLogEntrySchema).default([]),
});

export type Id = string;
export type Unit = z.infer<typeof unitSchema>;
export type Allergen = z.infer<typeof allergenSchema>;
export type Ingredient = z.infer<typeof ingredientSchema>;
export type Bottle = z.infer<typeof bottleSchema>;
export type PantryItem = z.infer<typeof pantryItemSchema>;
export type RecipeIngredient = z.infer<typeof recipeIngredientSchema>;
export type Recipe = z.infer<typeof recipeSchema>;
export type Substitution = z.infer<typeof substitutionSchema>;
export type Collection = z.infer<typeof collectionSchema>;
export type RecipeUserData = z.infer<typeof recipeUserDataSchema>;
export type MakeLogEntry = z.infer<typeof makeLogEntrySchema>;
export type BarFile = z.infer<typeof shape>;

/** Problems a per-record schema cannot see: duplicate ids, dangling references and parent loops. */
function findIntegrityErrors(data: BarFile): string[] {
  const errors: string[] = [];

  const collectIds = (kind: string, ids: Id[]): Set<Id> => {
    const seen = new Set<Id>();
    for (const value of ids) {
      if (seen.has(value)) errors.push(`Duplicate ${kind}: "${value}"`);
      seen.add(value);
    }
    return seen;
  };
  const check = (known: Set<Id>, kind: string, owner: string, ids: Id[]) => {
    for (const value of ids) {
      if (!known.has(value)) errors.push(`${owner} refers to ${kind} "${value}", which does not exist`);
    }
  };

  const ingredients = collectIds('ingredient', data.ingredients.map((i) => i.id));
  const bottles = collectIds('bottle', data.bottles.map((b) => b.id));
  const recipes = collectIds('recipe', data.recipes.map((r) => r.id));
  collectIds('collection', data.collections.map((c) => c.id));
  collectIds('pantry item', data.pantry.map((p) => p.ingredientId));
  collectIds('recipe user data', data.recipeUserData.map((u) => u.recipeId));
  collectIds('make log entry', data.makeLog.map((l) => l.id));

  for (const i of data.ingredients) {
    if (i.parentId) check(ingredients, 'ingredient', `Ingredient "${i.id}"`, [i.parentId]);
  }
  for (const b of data.bottles) check(ingredients, 'ingredient', `Bottle "${b.id}"`, [b.ingredientId]);
  for (const p of data.pantry) check(ingredients, 'ingredient', 'A pantry item', [p.ingredientId]);
  for (const r of data.recipes) {
    for (const line of r.ingredients) {
      const owner = `Recipe "${r.id}"`;
      check(ingredients, 'ingredient', owner, [line.ingredientId, ...line.alternativeIngredientIds]);
      check(bottles, 'bottle', owner, line.preferredBottleIds);
    }
  }
  for (const s of data.substitutions) {
    check(ingredients, 'ingredient', 'A substitution', [s.ingredientId, s.substituteId]);
    check(recipes, 'recipe', 'A substitution', s.recipeIds ?? []);
  }
  for (const c of data.collections) check(recipes, 'recipe', `Collection "${c.id}"`, c.recipeIds);
  for (const u of data.recipeUserData) check(recipes, 'recipe', 'Saved recipe data', [u.recipeId]);
  // makeLog is not checked: it is history, and stays true after its recipe is deleted.

  const parentOf = new Map(data.ingredients.map((i) => [i.id, i.parentId]));
  for (const start of parentOf.keys()) {
    const seen = new Set<Id>();
    let current: Id | null | undefined = start;
    while (current && !seen.has(current)) {
      seen.add(current);
      current = parentOf.get(current);
    }
    if (current === start) errors.push(`Ingredient "${start}" is its own ancestor`);
  }
  return errors;
}

export type ParseResult = { ok: true; data: BarFile } | { ok: false; errors: string[] };

/** Validates the original bar-data.json or one of the app's own exports. */
export function parseBarFile(input: unknown): ParseResult {
  const parsed = shape.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.map((i) => `${i.path.join('.') || 'file'}: ${i.message}`),
    };
  }
  const errors = findIntegrityErrors(parsed.data);
  return errors.length > 0 ? { ok: false, errors } : { ok: true, data: parsed.data };
}
