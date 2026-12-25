# Absinthe Minded: build spec

Build Absinthe Minded, a personal web app that catalogs the bottles in my home bar and my cocktail recipes, and tells me what I can make right now. My real data is in `bar-data.json`, next to this file. Read both files fully before you write code.

## What it must do

1. Show every bottle I own, and let me add, edit, finish and delete bottles.
2. Show every recipe, and let me add, edit and delete recipes.
3. Tell me which recipes I can make with what is on hand, and exactly what is missing from the rest.
4. Help me use up the bottles I want gone first.
5. Work well on a phone, one-handed, while I am making drinks.

## Technical defaults

I have not chosen a platform. These are assumptions, so change any of them if I ask.

- **Name:** Absinthe Minded. Use it for the page title, header, PWA manifest `name` and `short_name`, and export file names (`absinthe-minded-YYYY-MM-DD.json`). Use `absinthe-minded` for the package and database names.
- **App:** installable web app (PWA) that works offline. No account, no server, one user.
- **Stack:** React, TypeScript (strict), Vite, React Router. Use current stable versions.
- **Storage:** IndexedDB through Dexie. Call `navigator.storage.persist()` and show in Settings whether it was granted.
- **Validation:** Zod schemas for everything imported, with TypeScript types inferred from them.
- **Tests:** Vitest for logic, Playwright for the main flows.
- **Structure:** put matching, scaling and unit formatting in plain functions under `src/domain/`, with no React or database imports.

Data stays on one device. Moving it to another device is done with export and import (see Settings). If I later want live sync, that means adding a backend, so keep all database calls behind one `src/data/` module.

## The data file

`bar-data.json` holds 68 ingredients, 39 bottles, 36 pantry items, 84 recipes, 5 substitutions and 3 collections. IDs are stable slugs. Seed the database from it on first launch only, and never overwrite my edits on later launches.

```ts
type Id = string;
type Unit = 'oz' | 'tsp' | 'cup' | 'dash' | 'drop' | 'pinch' | 'rinse' | 'leaf' | 'piece';

interface BarData {
  schemaVersion: 1;
  exportedAt: string;            // YYYY-MM-DD
  units: Unit[];
  ingredients: Ingredient[];
  bottles: Bottle[];
  pantry: PantryItem[];
  recipes: Recipe[];
  substitutions: Substitution[];
  collections: Collection[];
}

// A kind of thing a recipe can ask for, such as "Aged or gold rum". Not a product.
interface Ingredient {
  id: Id;
  name: string;
  category: 'spirit' | 'liqueur' | 'fortified-wine' | 'wine' | 'bitters'
          | 'syrup' | 'juice' | 'mixer' | 'dairy' | 'pantry';
  parentId: Id | null;           // used for matching, see below
  contains: Allergen[];
  mayContain: Allergen[];
  aliases: string[];             // include in search
  note: string | null;
}
type Allergen = 'tree-nuts' | 'dairy';

// A physical bottle. Two bottles of Campari are two records.
interface Bottle {
  id: Id;
  name: string;
  brand: string | null;
  ingredientId: Id;
  sizeMl: number | null;         // null = unknown
  abv: number | null;            // percent, null = unknown
  fillPercent: number | null;    // 0-100, null = unknown
  fillSource: 'photo-estimate' | 'measured' | 'unknown';
  status: 'in-stock' | 'finished';
  useFirst: boolean;
  useInMixing: boolean;          // false = ignore when matching recipes
  identification: 'owner' | 'label' | 'guess';
  needsReview: boolean;
  reviewQuestion: string | null;
  notes: string | null;
  photo: string | null;          // always null in the seed
  addedOn: string;
}

// Everything that is not tracked as a bottle. One record per ingredient.
interface PantryItem {
  ingredientId: Id;
  status: 'have' | 'out' | 'unknown';
  onShoppingList: boolean;
  notes: string | null;
}

interface Recipe {
  id: Id;
  name: string;
  menuSection: string;           // heading from my original menu
  servings: number;              // amounts are for this many drinks
  ingredients: RecipeIngredient[];
  method: 'shake' | 'stir' | 'build' | 'layer' | 'muddle' | 'swizzle' | 'drip' | 'clarify';
  glass: 'flute' | 'shot' | 'highball' | null;  // null = not specified; allow more values
  garnish: string | null;        // text only, never blocks a match
  instructions: string;          // may contain newlines
  origin: 'menu' | 'chat' | 'user';             // use 'user' for recipes I add
  testStatus: 'standard' | 'untested' | 'tested';
  sourceUrl: string | null;
  notes: string | null;
  tags: string[];
}
interface RecipeIngredient {
  ingredientId: Id;
  amount: number;
  unit: Unit;
  preferredBottleIds: Id[];      // best bottles to pour, in order. A hint, not a requirement
  alternativeIngredientIds: Id[]; // equally good, e.g. orange OR pineapple juice
  note: string | null;
}

interface Substitution {
  ingredientId: Id;              // what the recipe asks for
  substituteId: Id;              // what can stand in
  ratio: number;
  recipeIds: Id[] | null;        // null = any recipe
  notes: string | null;
}

interface Collection { id: Id; name: string; recipeIds: Id[]; }
```

The app also needs its own tables, which are empty at the start:

- `recipeUserData`: `recipeId`, `favorite`, `rating` (1 to 5 or null), `personalNotes`
- `makeLog`: `id`, `recipeId`, `madeAt`, `servings`, `notes`

### How sure the data is

I listed my bar partly from photos, so the data records how each bottle was identified. Never show a guess as a fact.

- `owner` (5 bottles): I named it myself.
- `label` (26 bottles): read from the label, embossing or logo in a photo.
- `guess` (8 bottles): the label was partly hidden.

11 bottles have `needsReview: true` with a question for me to answer. All fill levels are estimates from photos, and unknown sizes and strengths are `null`. Show "unknown" for those. Do not fill in typical values.

Recipe amounts are standard proportions from a menu Claude wrote for me. Only the two recipes with a `sourceUrl` link to a published source.

## Matching: what can I make?

This is the core of the app. Write it as a pure function and test it first.

**Step 1: build the set of ingredients on hand.**

- For each bottle with `status = 'in-stock'` and `useInMixing = true`, add its `ingredientId` **and every ancestor** by following `parentId`.
- Add each pantry ingredient with `status = 'have'`.

So Milagro Silver satisfies both `tequila-silver` and `tequila`. It does not work downward or sideways: a recipe asking for reposado is not satisfied by silver, and a vermouth of unknown style satisfies neither sweet nor dry.

**Step 2: give each recipe ingredient the first result that applies.** The accepted IDs are `ingredientId` plus `alternativeIngredientIds`.

1. `ready`: any accepted ID is on hand.
2. `swap`: a substitution for an accepted ID applies to this recipe, and its `substituteId` is on hand.
3. `check`: an accepted ID is a pantry item with status `unknown`.
4. `missing`: none of the above.

**Step 3: the recipe takes its worst ingredient's result,** in the order `ready`, `swap`, `check`, `missing`.

Return the result for each ingredient too, so the screen can say "Swap: Grand Marnier for triple sec" or "Check: ginger beer". Also flag a recipe line when every bottle that satisfies it has `needsReview = true`, and show "relies on an unconfirmed bottle".

Do not match on quantity in version 1, since most fill levels are unknown.

**Three deliberate choices in the data, not bugs:**

- Everclear and the boxed Chairman's Reserve rum have `useInMixing: false`. Everclear is far stronger than vodka and must never satisfy a vodka recipe. The rum is for sipping.
- Basil gin and chili mezcal have no parent, so a basil gin never lands in a Negroni.
- `lime` (the fruit) and `lime-juice` are separate ingredients.

## Screens

Use four tabs at the bottom on phones: Make, Bottles, Recipes, Shopping. Settings opens from an icon in the header.

### Make (home)
- Recipes grouped as Ready, Ready with a swap, Check your pantry, and Missing something. Sort Missing by fewest missing ingredients.
- Filters: use-first bottles, base spirit, method, collection, favorites, "no nuts" and "no dairy".
- "Use first" keeps recipes where any `preferredBottleIds` entry is an in-stock bottle with `useFirst = true`.
- A "Surprise me" button that picks from Ready with the current filters applied.
- In the Check group, let me tap an unknown item to mark it Have or Out right there. The list updates at once.

### Bottles
- List grouped by ingredient category, with search by name, brand and ingredient alias. Filters: use first, needs review, finished.
- Each row shows the name, type, fill level and badges for "use first" and "unconfirmed".
- Bottle page: all fields, a fill slider (moving it sets `fillSource` to `measured`), a photo from the camera or library, and the recipes that use the bottle.
- "Finished" is one tap with undo. Finished bottles stay in history. Deleting is separate and asks first.
- **Review queue:** step through `needsReview` bottles one at a time, showing the question. I can confirm or edit. Either one clears `needsReview` and sets `identification` to `owner`.

### Recipes
- List with search across names, ingredients and aliases, plus the filters from Make.
- Recipe page: amounts, method, instructions, garnish, notes, source link, allergen warnings and each ingredient's match result. Name the actual bottle to pour, using the first in-stock preferred bottle, then any other in-stock match.
- Servings control with quick buttons for 1, 2, 4 and 12. Scale from `recipe.servings`, since one recipe makes 4 and another makes 8.
- Show ounces as fractions (¼, ½, ¾), with a setting for millilitres (1 oz = 30 ml). Leave dashes, drops, leaves, pinches and pieces as counts.
- Mark `untested` recipes clearly. Let me set them to `tested`.
- "I made this" adds to the log. It does not change bottle levels.
- Editor: pick ingredients from the list or create a new one inline. Warn, but do not block, when a recipe combines a cream liqueur (`irish-cream`, `rhino-cream`) with lemon or lime juice, because it curdles.

### Shopping
- Pantry items with `onShoppingList = true`, plus bottles I add. Ticking an item off sets a pantry item to `have`, or opens "add bottle" for a bottle.
- From any recipe, "Add what's missing" puts its `missing` and `out` ingredients on the list.
- When I finish a bottle and no other in-stock bottle covers its ingredient, offer to add it.

### Settings
- Export everything to one JSON file, including favorites, notes, log and photos. Import that file or the original `bar-data.json`.
- Import validates first, shows what will change, and offers Replace all or Merge by ID. A failed import changes nothing.
- Ounces or millilitres, light or dark or system theme, and reset to the original data (asks first).

## Allergens

Work these out from the recipe's ingredients. Do not store them on recipes. Say "Contains" for `contains` and "May contain" for `mayContain`, and treat both as unsafe in the "no nuts" and "no dairy" filters. Also check the ingredients of any swap being offered. Add a short line saying to check the actual label.

## Design

- Built for a dim room and wet hands: large type, tap targets of at least 44 px, strong contrast, and a dark theme that looks intentional.
- On a recipe page, keep the screen awake with the Wake Lock API where it is supported.
- Never use color alone to show a match result. Add an icon and a word.
- Usable by keyboard and screen reader, meeting WCAG 2.2 AA.
- Every list needs a useful empty state.

## Acceptance tests

Write these as automated tests against the unmodified `bar-data.json`. I checked the counts with a separate implementation of the matching rules.

| Scenario, each from fresh data | ready | swap | check | missing |
| --- | --- | --- | --- | --- |
| Seed data as is | 20 | 2 | 62 | 0 |
| Every pantry item set to `have` | 84 | 0 | 0 | 0 |
| Every pantry item `have`, except `triple-sec` is `out` | 75 | 9 | 0 | 0 |
| `midori` finished | 18 | 1 | 57 | 8 |
| `campari-1` finished (a second bottle remains) | 20 | 2 | 62 | 0 |
| `titos-1` and `titos-2` finished (Everclear remains) | 17 | 2 | 54 | 11 |
| `wild-turkey-101-rye` finished | 15 | 7 | 62 | 0 |
| `martini-rossi-rosso` finished | 13 | 2 | 60 | 9 |
| Same, and `grassotti-vermouth` changed to `vermouth-sweet` | 20 | 2 | 62 | 0 |

Also test that:

- [ ] The seed's two swap recipes are `jasmine` and `japanese-slipper`.
- [ ] The "use first" filter returns 51 recipes on the seed data.
- [ ] Nine recipes contain or may contain tree nuts, and ten contain or may contain dairy, before swaps.
- [ ] Every ID reference in the file points to a real record, and import rejects a file where one does not.
- [ ] `mai-tai` scaled to 4 gives 4 oz aged rum, 4 oz black rum, 3 oz lime, 2 oz triple sec and 2 oz orgeat.
- [ ] `melon-glitter-drop` scaled to 8 doubles its amounts, because the recipe makes 4.
- [ ] Export, reset, then import gives back identical data.
- [ ] Edits survive a reload, and the app opens and works offline after the first visit.

## Build order

Stop after each step so I can try it.

1. Project setup, schemas, seeding, and the matching function with all the tests above.
2. Make and Recipes, read-only, with scaling.
3. Bottles, pantry status and the review queue.
4. Recipe editor, favorites, ratings, notes and log.
5. Shopping, export and import.
6. Offline install, accessibility pass and Playwright tests.

## Not in version 1

Accounts, sync, sharing, barcode scanning, recognizing bottles from photos, automatic level tracking, price tracking and AI recipe suggestions. Do not build these, but do not make them hard to add.
