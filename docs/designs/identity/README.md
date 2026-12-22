# LingoBlack identity

**Related:** [the rebranding decision](../../rebranding/decision.md) · [design-system.md](../design-system.md) · [klopo.md](./klopo.md) · issue #215

**Status:** drawn and built on 2026-11-28 (#215, Stage 2). Klopo has a brief and no art yet.

What LingoBlack looks like: the mark, the wordmark, the colors, the icon files and how each was made. The reasons for the name are in the rebranding decision. This file is about the drawing.

---

## At a glance

| Part | What it is |
| --- | --- |
| The mark | A black diamond, the sign for an expert ski run, cut into four facets and lit from the upper left |
| The gold ridge | A tapered gold line on the two upper edges, widest at the peak. It reads as a summit |
| The wordmark | "Lingo" at weight 500 and "Black" at weight 900, the weight type designers call Black. Inter, tight tracking |
| On dark surfaces | The same stone, lit differently: the facets catch more light and a soft backlight sets it apart. No outline |
| Colors | Near-black ink, amber for the one main action, blue for links and progress |
| The mascot | Klopo, a blacksmith. See [klopo.md](./klopo.md) |
| Never | A stock icon as the logo, an outline around the diamond, "LB" as a logo, the name as two words |

---

## The mark

Drawn on a 32 by 32 grid. The diamond is 24 wide and 30 tall, a little taller than a ski sign, so it also reads as a cut stone.

| Shape | Path | Color |
| --- | --- | --- |
| Body | `M16 1 28 16 16 31 4 16Z` | `--mark` |
| Upper left facet | `M16 1 4 16 16 12.5Z` | `--mark-facet` |
| Upper right facet | `M16 1 16 12.5 28 16Z` | `--mark-facet` at 55% |
| Lower left facet | `M4 16 16 31 16 12.5Z` | `--mark-facet` at 28% |
| Lower right facet | None. It is the body's black | |
| Gold ridge | `M4 16 16 1 28 16 16 3.6Z` | `--mark-gleam` |

The four facets meet at a point above the center (16, 12.5), which is what makes it look cut and not flat.

In the app the mark is the `BrandMark` component (`apps/web/src/components/brand-mark.tsx`), and its colors are tokens in `packages/ui/src/styles/globals.css`:

| Token | Light theme | Dark theme |
| --- | --- | --- |
| `--mark` | `ink-1000` `#030407` | The same |
| `--mark-facet` | `ink-800` `#252932` | `ink-700` `#424854` |
| `--mark-gleam` | `amber-500` `#f5b005` | `amber-400` `#fec71d` |
| `--mark-halo` | None | A 1 px soft white rim and a 7 px soft blue glow |

**Why there is no outline in the dark theme.** The first version outlined the diamond in gold on navy. The owner's note: that changes the logo too much. So the stone stays the same and only the light changes.

**Contrast.** The body is not paired with a surface in `tokens.test.ts`, because a logo is exempt from contrast rules (WCAG 1.4.11) and black can't measure 3:1 against a black page. The gold ridge on the body is paired and passes. The backlight is checked by eye.

---

## The wordmark

- One word: **LingoBlack**. The rules for writing it are in the rebranding decision.
- "Lingo" is weight 500. "Black" is weight 900.
- It takes the heading color (`text-foreground-strong`), so it is near-black on light and near-white on dark.
- It is text, not a drawing, so it scales with the type and a screen reader reads it. `translate="no"` keeps browser translators off it.

---

## Colors

The app's tokens come in three tiers, described at the top of `globals.css` and in [design-system.md](../design-system.md). The rebrand added one ramp and repointed some roles. No component changed.

### The ink ramp

Near-black with a trace of the navy hue (hue 266), so it sits with the blues and the neutrals already there.

| Step | Value | Used for |
| --- | --- | --- |
| `ink-700` | `#424854` | Dark theme borders, the lit facet in the dark theme |
| `ink-750` | `#303540` | Dark theme chips, quiet buttons, selected rows |
| `ink-800` | `#252932` | Dark theme menus and progress tracks, the lit facet in the light theme |
| `ink-850` | `#1a1e26` | Dark theme cards |
| `ink-900` | `#101319` | Dark theme page |
| `ink-950` | `#090b10` | Dark theme sidebar |
| `ink-1000` | `#030407` | The mark's body, and the hero in both themes |

### What moved from navy to black

| Role | Before | Now |
| --- | --- | --- |
| The hero, light theme | `blue-950`, a navy panel | `ink-1000`, a black slab on the light page |
| The hero, dark theme | `blue-900`, a blue panel | `ink-1000`, the one surface darker than the page, with a border and a soft backlight |
| Dark theme page, sidebar, cards, menus, chips, borders | The navy ramp | The ink ramp, step for step |
| Hero secondary text | Pale blue | `neutral-300` |

### What stayed

- **Amber is the one main action on a screen.** That rule is from #151 and is unchanged.
- **Blue** is still links, the selected item, focus rings and progress.
- **The light theme's page, cards and text.**
- **Status colors:** green, orange and red.

### Proof

Every text and control pairing is measured in both themes by `packages/ui/src/styles/tokens.test.ts`: a WCAG 2.2 ratio and an APCA target for each. After the change all 319 tests pass, and so do the 994 browser specs, which include an axe check of every preview state in both themes. Body text needs 7:1 there, secondary text 4.5:1 and control borders 3:1, which is stricter than the 4.5:1 and 3:1 [the rebranding plan](https://github.com/hereisphil/lingoblack/blob/capstone-final/docs/rebranding/plan.md) asked for.

---

## Icon files

In `apps/web/public`, with the names [seo.md](../../seo.md) planned.

| File | Size | What it is | Source |
| --- | --- | --- | --- |
| `favicon.ico` | 16, 32 and 48 px | The one Google reads. One version for every background, with a faint backlight baked in | [`icon-static.svg`](./icon-static.svg) |
| `icon.svg` | Any | The favicon in browsers that take SVG. It follows the browser's light or dark theme | [`icon.svg`](./icon.svg) |
| `apple-touch-icon.png` | 180 px | The home screen icon: the backlit diamond on a black ground. No transparency, because iOS fills it with black | [`app-icon.svg`](./app-icon.svg) |
| `og/default.png` | 1200 by 630 px, 330 KB | The link-preview image: the mark, the wordmark and the home page's headline | [`og-default.svg`](./og-default.svg) |

[`mark.svg`](./mark.svg) is the mark by itself, for anything else.

**How the PNG files were made.** Each SVG was opened in headless Chromium at its final size, with Inter loaded from the repository's own font package, and saved as a PNG. The `.ico` wraps the three small PNG files. Nothing was drawn or exported by hand, so changing a source and rendering again gives the same result.

**Not done here.** The `og:image` tags are not in `index.html` yet. They need an absolute address, so they belong to #212 once the site is on `lingoblack.com`. The page title says LingoBlack since Stage 3.

**If the mark changes,** change it in four places: `BrandMark`, the tokens, the SVG sources in this folder, and the rendered files.

---

## Log

| Date | Update |
| --- | --- |
| 2026-11-28 | First mark: black diamond, four facets, gold ridge. Wordmark in two weights. Replaced the stock book icon |
| 2026-11-28 | Dark theme: the gold outline was removed after the owner's review, and replaced by lighter facets and a backlight |
| 2026-11-28 | Favicon, app icon and link-preview image made from the mark |
| 2026-11-28 | Palette: the hero and the dark theme moved from navy to the ink ramp |
