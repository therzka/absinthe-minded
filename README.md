# Absinthe Minded

A home bar app that suggests a cocktail you can make from what you have. It is made to sit on the bar on a small tablet, upright or sideways, and works on a phone too.

**[Try the example](https://therzka.github.io/absinthe-minded/)** or **[make your own copy](https://github.com/new?template_owner=therzka&template_name=absinthe-minded)**

<p>
  <a href="https://therzka.github.io/absinthe-minded/"><img src="docs/sizzle-reel.webp" width="320" alt="Short video of the app: get a drink suggestion, search by flavor, track your bar inventory, see what you can make, scale a recipe and save favorites"></a>
</p>

<p>
  <img src="docs/home.png" width="260" alt="Home screen suggesting a drink on a bold poster color">
  <img src="docs/drinks.png" width="260" alt="Grid of drinks that can be made now, with search and filters">
  <img src="docs/recipe.png" width="260" alt="Recipe with amounts and what is in stock">
</p>

- Opens on a drink you can make now. Swipe for another.
- Search and filter by ingredient, flavor and more.
- Mark bottles and pantry items in or out, and the drinks follow.
- Scale servings and save favorites.

There is no account or server. Changes are saved in your own browser, so anything you change in the example is only visible to you.

## Put it on a tablet

1. On the tablet, open Safari (iPad) or Chrome (Android) and go to `therzka.github.io/absinthe-minded`, or the address of your own copy. An old iPad works too, as long as it has iOS 12.2 or newer.
2. Add it to the home screen, so it opens with one tap:
   - **iPad:** Share > **Add to Home Screen**. Leave **Open as Web App** on if you see it.
   - **Android:** the three-dot menu > **Add to Home screen**.
3. Open it from the new icon and leave it on the home page.
4. Keep the tablet plugged in. The app asks the screen to stay awake. If it still goes dark, change the screen timeout in the tablet's display settings.

To keep guests in the app, use [Guided Access](https://support.apple.com/en-us/ht202612) on an iPad or [app pinning](https://support.google.com/android/answer/9455138) on Android.

**Getting around:** the home page suggests a new drink every minute. Swipe or tap **Something else** for another, and **Make this** for the recipe. **Browse drinks** and **Inventory** are always in the menu. After 10 minutes without a touch, it goes back to the home page.

Mark what you have on the tablet itself, because each device keeps its own list.

## Run it

Needs Node 22.22 or newer.

```sh
npm install
npm run dev
```

`npm test` runs the tests, and `npm run build` writes a static site to `dist/` that works on any host.

## Make it your bar

This is a template repository. Choose **Use this template** > **Create a new repository** to start your own copy, public or private.

- `bar-data.json` is the starting bar: ingredients, bottles, pantry and recipes. Replace its contents with your own. The tests use their own sample bar, so they keep passing.
- `added-drinks.json` is for drinks added later, in the same format. The next load picks them up without touching changes already saved in the browser.
- With Claude Code, the [add-bar-cocktails](.claude/skills/add-bar-cocktails/SKILL.md) skill adds a drink for you: "add a Paper Plane".
- `src/domain/schema.ts` describes the format and checks the data when the app starts.

The starting data is copied into the browser on the first visit only. After changing `bar-data.json`, clear the site's data to see it.

### Give it a website

1. In your copy, go to **Settings > Pages** and set **Source** to **GitHub Actions**.
2. Go to **Actions > Deploy to GitHub Pages** and choose **Run workflow**. After this, every push to `main` updates the site.

A private copy can have a website too, but GitHub Pages needs a paid plan for that. The site itself is still open to anyone with the link, including your bar list.

## How it is built

React, TypeScript, Vite and [Dexie](https://dexie.org) for storage in the browser. The matching rules are plain functions in `src/domain/`.

## License

[MIT](LICENSE). The fonts, [Shrikhand](https://fonts.google.com/specimen/Shrikhand) and [Karla](https://fonts.google.com/specimen/Karla), are under the SIL Open Font License.
