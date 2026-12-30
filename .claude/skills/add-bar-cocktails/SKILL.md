---
name: add-bar-cocktails
description: Add new cocktails to the Absinthe Minded bar app. Use when someone asks to add a drink or recipe, or a new ingredient for one.
---

# Add cocktails

New drinks go in `added-drinks.json`. Leave `bar-data.json` alone: it is copied into each browser on the first visit only, so later changes to it are not seen by anyone who has already opened the app. Additions are picked up on the next load.

## 1. Find the recipe

- Look up a published recipe and use its amounts. Never make amounts up. Put the page's address in `sourceUrl`.
- When someone gives their own recipe, use exactly what they gave, with `"origin": "user"` and `"sourceUrl": null`.
- Write the instructions in your own words, short, like the others: "Shake, strain".
- Ask if anything is unclear, such as which of two well-known versions they want.
- Check that the drink is not already in `bar-data.json` or `added-drinks.json`.

## 2. Add it

Add to `recipes` in `added-drinks.json`. This shows the shape, with values to replace:

```json
{
  "id": "drink-name",
  "name": "Drink Name",
  "menuSection": "Gin",
  "servings": 1,
  "ingredients": [
    {
      "ingredientId": "gin",
      "amount": 1.5,
      "unit": "oz",
      "preferredBottleIds": [],
      "alternativeIngredientIds": [],
      "note": null
    }
  ],
  "method": "shake",
  "glass": null,
  "garnish": null,
  "instructions": "Shake, strain",
  "origin": "chat",
  "testStatus": "standard",
  "sourceUrl": "https://example.com/the-recipe",
  "notes": null,
  "tags": []
}
```

- `src/domain/schema.ts` lists the allowed units, methods and categories. Convert other units, such as 30 ml to 1 oz.
- `menuSection`: reuse one from `bar-data.json`.
- `ingredientId`: use an existing one where it fits. Pick the most specific kind the recipe calls for (`tequila-reposado`), or the general one (`tequila`) when any will do.
- `preferredBottleIds`: bottles from `bar-data.json` that suit it best, or empty.
- `alternativeIngredientIds`: only for ingredients the recipe says are equally good.
- `testStatus`: `standard` for a published recipe, `untested` for a new idea.
- `tags`: a flavor from `src/domain/flavors.ts`, only if the worked-out flavors miss an obvious one.

## 3. Add any new ingredient

Only if nothing existing fits. In `added-drinks.json`, add to `ingredients`:

```json
{
  "id": "new-ingredient",
  "name": "New ingredient",
  "category": "liqueur",
  "parentId": null,
  "contains": [],
  "mayContain": [],
  "aliases": [],
  "note": null
}
```

- `contains` and `mayContain` take `tree-nuts` and `dairy`. Look these up. They drive the allergy warnings.
- `parentId` is for a specific kind of something, such as `rum-aged` under `rum`.
- For anything not tracked as a bottle, also add to `pantry`: `{ "ingredientId": "new-ingredient", "status": "unknown", "onShoppingList": false, "notes": null }`.
- Give a liquid a color in `COLORS` in `src/ui/liquids.ts`, and a flavor in `PROFILES` in `src/domain/flavors.ts`.

Do not say a bottle is in stock unless the person says they have it. They can add one on the Inventory screen.

## 4. Check it

Run `npm test` and `npm run build`. `tests/additions.test.ts` checks the new entries: ids, source, flavor, liquid color, and contrast with the background. Fix the entry, not the test.

Then run `npm run dev` and open the drink under Browse drinks > All. Look at the glass, the amounts and the flavors.

## 5. Finish

Commit as the person prefers. A push to `main` also updates the GitHub Pages site. Tell them which drinks were added, with a link to each source, and whether they can be made now or what is missing.
