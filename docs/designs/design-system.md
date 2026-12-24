# Design system

How LingoBlack's screens are built to look and read: the color tokens and why they are shaped this way, dark mode, type, spacing, depth, and the accessibility rules behind them.

Three places hold the rest:

- **[`.cursor/rules/ui-design.mdc`](../../.cursor/rules/ui-design.mdc)** is the short list of floors every learner-facing screen must meet, and which lint rule or spec enforces each. Read it before touching a screen.
- **[`identity/`](./identity/README.md)** has the mark, the wordmark, the icons, the ink ramp and [Klopo's brief](./identity/klopo.md).
- **[`packages/ui/src/styles/globals.css`](../../packages/ui/src/styles/globals.css)** has the values. This page explains them. When the two disagree, the code is right and this page is out of date.

The system came out of the dashboard redesign (#151, November 2026) and the rename (#215), which moved the hero and the dark theme from navy to near-black. The full plan, with its evidence and measurements, is `docs/designs/REDESIGN.md` at the tag [`capstone-final`](https://github.com/hereisphil/lingoblack/blob/capstone-final/docs/designs/REDESIGN.md).

## Color

### OKLCH

Every color is written as `oklch(L C H)`: lightness from 0 to 1, chroma (how colorful), and hue as an angle. Equal L means equal perceived lightness whatever the hue, which HSL does not give: in HSL a yellow at 50% looks far brighter than a blue at 50%. So a ramp is built by stepping L evenly, and contrast stays predictable when the hue changes. OKLCH is built into CSS and is what Tailwind v4 uses. All colors fit in sRGB, so no screen needs a fallback.

### Three tiers of tokens

1. **Primitives** in `:root`: ramps named by hue and step (`neutral`, `ink`, `navy`, `blue`, `amber`, `orange`, `green`, `red`). They are **not** Tailwind utilities, so there is no `bg-amber-400` to reach for.
2. **Roles**: names that say what a color is for (`--background`, `--card`, `--hero`, `--cta`, `--foreground`, `--border-strong`). One block for light, one for `.dark`. The shadcn names (`--primary`, `--muted-foreground`) are roles too.
3. **Utilities**: `@theme inline` turns each role into a class (`bg-hero`, `text-cta-foreground`).

A component that says `bg-hero` doesn't care what color the hero is. A ramp can be retuned, or the main button's color swapped, without touching a component. That is why `ui-design.mdc` allows role classes only.

### Two contrast measures, both required

- **WCAG 2.2 contrast ratio** (1:1 to 21:1) is the legal baseline.
- **APCA** (Lc, about 0 to 106) is a perceptual measure proposed for WCAG 3. It isn't a standard yet, but WCAG 2 overstates contrast for dark pairs: the old dark theme's gray text passed WCAG at 5.8:1 and scored Lc 45, and people said the words disappeared.

Every pairing must pass both. [`tokens.test.ts`](../../packages/ui/src/styles/tokens.test.ts) checks each one in both themes, with these thresholds:

| Kind of pairing | WCAG 2.2 | APCA Lc |
| --- | --- | --- |
| Headings, numbers and reading text on page, card and sidebar | 7:1 | 90 |
| Short reading text on chips, menus and tinted panels | 7:1 | 75 |
| Secondary text, 16 px and up, on the main surfaces | 4.5:1 | 75 |
| Secondary text on chips and tinted panels | 4.5:1 | 60 |
| Button labels at rest and on hover | 4.5:1 | 75 |
| Button labels while pressed, and bold 16 px labels | 4.5:1 | 60 |
| Links and status words, with an icon or at 16 px semibold | 4.5:1 | 60 |
| Control borders, focus rings, icons, chart marks | 3:1 | 30 |

A new role gets a pairing in that test, saying what it sits on, or the test fails.

### Surfaces

From the back of the page forward:

| Role | Light | Dark |
| --- | --- | --- |
| `--sidebar` | `neutral-50` | `ink-950` |
| `--background` (the page) | `neutral-100` | `ink-900` |
| `--card` | white | `ink-850` |
| `--popover` (menus) | white | `ink-800` |
| `--muted`, `--secondary` (chips, tracks, quiet buttons) | `neutral-200` | `ink-750` |
| `--accent` (selected item) | `blue-100` | `ink-750` |
| `--hero` | `ink-1000` | `ink-1000` |
| `--warning-container` (tip card) | `orange-100` | `orange-950` |

**The hero is black in both themes.** In light it is the darkest shape on a pale page. In dark it is the one surface darker than the page, so it carries a visible border (`--hero-border`) and a soft blue backlight instead of a shadow. Switching themes moves nothing: the hero and its amber button are the same object day and night.

### Text

| Level | Role | Rule |
| --- | --- | --- |
| Strong | `--foreground-strong` | Headings and big numbers |
| Default | `--foreground` | Body text and labels |
| Muted | `--muted-foreground` | **16 px and larger only.** Anything at 14 px uses the default tone at weight 600 |
| On the hero | `--hero-foreground`, `--hero-muted-foreground` | Never the page's gray on the hero: gray on a colored or black ground looks washed out |

In dark mode muted text stays at L 0.86 or above, so it reaches Lc 75.

### The meaning on a study card

`--answer` colors the meaning on a study card, the answer the learner checks against (`text-answer`, #310). It is `blue-700` in light and `blue-300` in dark, both on `--card`: 6.8:1 and Lc 82 in light, 9.6:1 and Lc 69 in dark.

The meaning used `--primary`, which is `blue-200` in dark: so pale on ink that it read as body text. Rejected: changing dark `--primary`, which moves every brand button and link. Reusing `--emphasis`, which has the same values today but is tuned for a word inside a sentence. `blue-400`, which is bluer but scores Lc 53 on the dark card, under the 60 that colored text needs.

### The main button

`--cta` is amber, and it means **do this next**: one filled amber button per screen (`variant: "cta"`, size `touch-xl`, 56 px). Everything else is `outline`, `ghost` or `secondary`. `--primary` stays the brand blue for the few solid buttons that aren't the main action.

| State | Light | Dark |
| --- | --- | --- |
| Fill `--cta` | `amber-400` | `amber-300` |
| Label `--cta-foreground` | `neutral-950` | `navy-950` |
| Hover `--cta-hover` | `amber-300` | `amber-200` |
| Pressed `--cta-active` | `amber-500` | `amber-400` |
| 3 px bottom edge `--cta-edge` | `amber-700` | `amber-600` |

Amber was chosen over blue because it is the only option where both themes answer "where do I look" the same way, it gives the highest-contrast label, and blue against yellow is the pair red-green color blindness keeps. Its weak point is a white card, where the fill is only about 1.6:1. That is not a WCAG failure (the label identifies the button), but an amber button that doesn't stand out defeats its purpose. So it lives on the hero, or carries its darker edge. Orange was measured and rejected: neither white nor dark text reaches 4.5:1 comfortably on it.

### One color, one meaning

| Color | Means | Appears as |
| --- | --- | --- |
| Amber | Do this next | One filled button. The mark's gleam |
| Black (ink) | The brand, and today's study | The mark, the hero |
| Blue | Links, "you are here", progress, the answer | Links, the selected item, focus rings, progress bars and charts (`--viz-*`), the meaning on a study card (`--answer`) |
| Orange | A warm aside | The tip card, the days-of-study flame. Never a filled button |
| Green | Done | "All done", with a check |
| Red | Something went wrong or will be lost | Errors and destructive actions |

Status is never color alone: each has an icon, a shape or a word. Success and danger almost merge under red-green simulation, so the check and the word carry the meaning.

### Controls, focus and tints

- **Control borders** (inputs, radios, row buttons) use `--border-strong`, which meets 3:1. Card hairlines use `--border` and are decorative.
- **Focus** is one style everywhere: a solid 2 px outline in `--ring` with a 2 px gap, 6:1 or better. An outline, not a box-shadow ring, so Windows high-contrast mode draws it. The hero sets its own `--hero-ring`.
- **No transparent tints under text.** A 12% success tint gives a different contrast on a card, a page and a chip. Use the `--*-container` and `--*-container-foreground` pairs, which are 9:1 or better.
- **Judge a color in place.** The same amber looks brighter on black than on white, and a gray chip looks dirtier on a colored panel than on white. So the hero's second button and its progress track mix the hero's own color with its text color (`--hero-chip`), instead of reusing the page's gray.
- **`prefers-contrast: more`** turns muted text into default text and hairlines into control borders.

## Dark mode

Inverting the light theme fails, and each reason has a rule:

| Why inverting fails | Rule |
| --- | --- |
| Shadows don't show on a dark page | **Lighter means closer:** sidebar, page, card, menu, chip, each a step lighter. The hero is the exception, set apart by its border and backlight |
| Pure white text on pure black glares | The page is near-black ink with a trace of the navy hue, and the lightest text is `neutral-50` |
| Saturated colors vibrate on a dark ground | Accents get lighter and a little less colorful: the amber goes from `amber-400` to `amber-300`, the blues up several steps |
| A gray that works on white is too dim on black | Muted text stays at L 0.86 or above. Rank text by size and weight before color |

**The theme control** offers three labeled choices, each with an icon: **Match my device** (the default), **Light** and **Dark**. Never one button that cycles, because that hides the options. Some people with low vision read better in dark mode and most people read slightly better in light, so both are first-class. A script in `<head>` sets the class before the first paint, so nobody sees a flash of the wrong theme, and `color-scheme` makes scrollbars and form controls follow.

## Type

Inter Variable for everything.

The Latin file is preloaded from `index.html` (`apps/web/font-preload.ts` writes the tag at build time, with the file's hashed name), so most first paints already have it. When they don't, the text is drawn in `Inter Fallback`: Arial sized to Inter's widths and line height in `globals.css` (`size-adjust` 107.12%). The swap then changes the letters and keeps the widths (#330). Android has no Arial and falls back to Roboto unsized. Rejected: `font-display: optional` (a slow first visit would never show Inter) and hosting a copy of the file under a fixed name (it would drift from the package).

| Size | Weight | Used for |
| --- | --- | --- |
| 56 px, 72 px when its container is 520 px or wider | 700 | One big number per screen, such as the hero's count. Nothing else |
| 24 px on phones, 30 px from 640 px | 700 | The page heading (`h1`) |
| 20 px | 600 | Section headings |
| 18 px | 600 | The main button's label |
| 16 px | 600 | Row titles, second-level buttons |
| 16 px | 400 | Every sentence |
| 14 px | 600 | Short labels only (day names, language codes). Never a sentence, never gray |

- **Nothing under 14 px, and every sentence at 16 px or more.** Small text is harder to read in dark mode, and 16 px is the guidance for older adults.
- **One number is huge.** When several numbers are large, none of them wins.
- **Visual size and heading level are separate.** A course name can be an `h2` at 18 px, and the big number is styled text inside a sentence.
- **Stepped sizes, not `vw` or `clamp()`.** Viewport units ignore the user's zoom.
- Sentence case everywhere. No uppercase labels, which read worse and don't translate.

## Spacing and size

Each step of the spacing scale has one job:

| px | Job |
| --- | --- |
| 4 | An icon to its text |
| 8 | Items in a tight set: day marks, a title and its status line |
| 12 | A heading to its content. Buttons side by side |
| 16 | Parts inside one surface. The phone gutter, card padding on phones |
| 24 | Groups inside a surface. Card padding on desktop |
| 32 | Hero padding on desktop. Column gaps |
| 48 | Section to section |
| 64 | The bottom of the page |

Three distances do most of the work: 12 inside a group, 24 between groups, 48 between sections. One gap everywhere makes nothing read as belonging together.

**Control heights:** 56 px for the main button (`touch-xl`), 48 px for a second hero button (`touch-lg`), 44 px for everything else a learner taps (`touch`, `icon-touch`), with a mouse too.

**Radius:** 8 px for buttons and badges (`rounded-lg`), about 11 px for cards (`rounded-xl`), about 14 px for the hero (`rounded-2xl`), all from `--radius`. The hero has the largest radius on the page.

## Depth

Each theme uses the cue that works on its own ground: **shadows and hairlines in light, lightness steps and hairlines in dark.**

| Element | Light | Dark |
| --- | --- | --- |
| Cards | White on the page, a 1 px border, a small two-part shadow | Lighter than the page, a 1 px border, no shadow |
| Hero | The largest shadow (`--hero-shadow`) | A visible border and a soft blue backlight |
| Main button | A 3 px darker bottom edge and a short shadow | The same edge and a soft amber glow |
| Menus | The largest shadow | One step lighter again |

- **Real borders, not rings.** `ring-1` is a box shadow and vanishes in high-contrast mode. Where no edge should show, use a transparent border so forced-colors mode can still draw one.
- **The main button moves:** one step lighter and 1 px up on hover, one step darker and 2 px down when pressed. Nothing moves when the device asks for reduced motion.
- **Fewer lines.** Surface steps and spacing separate things first, borders last.

## Layout

The floors are in `ui-design.mdc`: logical properties for right-to-left languages, DOM order as reading order, container queries inside components and viewport breakpoints only for page shells, labels that wrap. Three more rules:

- **Design the phone on its own.** Stacking the desktop cards is not a phone layout. The main action is on the first screen at 375 px.
- **Check the first screen at 375 × 550 and at 320 × 450,** in English, with long titles and with pseudo-localized text. No sideways scrolling at 320 px or at 200% and 400% zoom.
- **Shortcut hints don't exist on touch,** so nothing on a phone depends on them. With a mouse or trackpad they show all the time, muted so they don't compete with the button's label (decided 2026-12-23, #314). Muted means small, with a thin outline and no fill, never gray: a key takes its button's label color, so it is as readable as the label on amber, white and ink. Details: `product-ux.md`, "Keyboard shortcuts on screen".

## Accessibility beyond WCAG

The target is WCAG 2.2 AA, checked by axe on every preview state. These go further:

- **One main task per screen,** visible without scrolling. W3C's cognitive accessibility guidance asks for it, and the amber button is how it shows.
- **Every graphic has a sentence that says the same thing.** A progress bar comes with "200 of 1,000 words started". If the sentence is cut, the graphic goes too.
- **Links are links.** Navigation uses `<Link className={buttonVariants(...)}>`, so a link isn't announced as a button.
- **No guilt.** Days of study never show a "missed" day and are never red. The count forgives one day off ("never miss twice"), and it hides at zero.
- **Light text on a black panel blurs for some people with astigmatism,** so the hero holds few words, in the largest type on the page, and never a paragraph.

## Changing a token

1. Change the primitive or the role in `globals.css`, in both `:root` and `.dark` if both themes move.
2. Run `bun run test` in `packages/ui`. `tokens.test.ts` measures every pairing in both themes.
3. A new role gets its utility in `@theme inline` and a pairing in `tokens.test.ts`.
4. Look at it in the app, in both themes, at 375 px and on a desktop. A color on a swatch tells you little about the same color in place.
