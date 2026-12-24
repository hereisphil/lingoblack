# Klopo: character brief

**Related:** [README.md](./README.md) · [the rebranding decision](../../rebranding/decision.md) · [design-system.md](../design-system.md) · issue #215

**Status:** brief written 2026-11-28, its open questions answered by the owner on 2026-12-23 (#225). No art exists. Until it does, Klopo is not on any screen: nothing ships with a placeholder character.

Who LingoBlack's mascot is, how he talks, where he appears, and what an illustrator needs to draw him. The copy lines here are examples of the voice. They are not shipped copy.

---

## At a glance

| Question | Answer |
| --- | --- |
| Name | **Klopodo**, "Klopo" for short. Said klo-PO-do and KLO-po. Never translated |
| What it means | *Klopodo* is Esperanto for effort |
| What he is | A blacksmith. A person, not an animal and not an object with a face |
| His job | The name LingoBlack sets a hard standard. Klopo is the welcome |
| His relation to the learner | A master to an apprentice: demanding, and on their side |
| How often he appears | Rarely. At most once on a screen, and never during a study session |
| Art | After sign-up opens, when there is a budget. This brief is what the artist starts from |

---

## Who he is

Klopo runs a forge and has done the same work every day for a long time. He is not impressed by a big first day. He is impressed by the tenth ordinary one.

He thinks the hard part is the point. A word that was easy to recall was not learned today. A word that took effort was.

He treats the learner as an adult who chose something difficult. He does not flatter, and he does not scold.

## Four traits

| Trait | What it means | What it rules out |
| --- | --- | --- |
| **Demanding** | He expects the work to be done, and says so plainly | Calling a two-minute session a triumph |
| **On your side** | A miss is information. A missed day is one day | Guilt, shame, or sad faces when the learner is away |
| **Honest** | He says when something will be hard, and how long it takes | "Learn Spanish in 5 minutes a day" |
| **Calm** | Short sentences. He has seen this before | Exclamation marks in a row, capitals, urgency |

## How he talks

He follows the same copy floors as the rest of the app (`ui-design.mdc`):

1. **No sentence over 12 words.**
2. **No idioms.** They translate badly. This matters more for Klopo than for anyone, because forge idioms are tempting. He never says "strike while the iron is hot" in English or Spanish. **The forge is in the drawing, not in the phrasing.**
3. **No em dashes.**
4. **The product's own words:** course, words, to review, learned, days of study, All done.
5. **He speaks to "you".** In `es-419` that is "tú", as in the rest of the app ([i18n.md](../../i18n.md)).
6. **He rarely says "I".** The subject is the learner's work.

The one exception to rule 2 is the easter egg: Zamenhof's proverb "Forĝu feron dum ĝi estas varmega", shown in Esperanto on the 404 page with its translation and a link to its source.

## Example lines

Drafts, to show the voice. Real copy goes through the `messages` objects and the owner's review. The Spanish drafts need a native speaker's read.

| Moment | `en` | `es-419` |
| --- | --- | --- |
| Before a first session | This will feel hard. That is it working. | Esto va a costar. Así es como funciona. |
| A session is finished | Good work. 16 words reviewed. | Buen trabajo. Repasaste 16 palabras. |
| Some words were missed | You missed 4. They come back tomorrow. | Fallaste 4. Vuelven mañana. |
| One day was missed | You missed yesterday. Today still counts. | Ayer no estudiaste. Hoy todavía cuenta. |
| Nothing left to review | All done. Come back tomorrow. | Todo listo. Vuelve mañana. |
| No course yet | No course yet. Pick one and start. | Aún no tienes curso. Elige uno y empieza. |
| Page not found | Nothing here. Your words are waiting. | Aquí no hay nada. Tus palabras te esperan. |

"One day was missed" follows [the days of study rule](../../product.md#days-of-study): one day off is forgiven. Klopo never announces a lost streak.

## Where he appears

| Place | Yes or no | Why |
| --- | --- | --- |
| An empty dashboard, an empty course list | Yes | There is room, and the learner needs a next step |
| The end of a session | Yes | The work is done. It is the moment to say so |
| A days of study milestone | Yes | Sparingly: the tenth day, the fiftieth |
| The 404 page | Yes | With the proverb |
| The welcome email, when email exists (#175) | Yes | One line, signed by him |
| During a study session | **No** | Nothing interrupts recall |
| Error messages, save failures | **No** | The learner needs the facts, not a character |
| Sign-in, sign-up, password forms | **No** | |
| The daily review limit (#231) | Yes, once art exists | A planned stop, not a failure. Standing at ease, the forge banked for the night. Until then the screen has no character |
| Terms, Privacy Policy, Code of Conduct | **No** | |
| Anything about money, when that exists | **No** | |

One Klopo moment on a screen, at most. He is never the main action: the amber button is.

Klopo is also the credited author of the starter mnemonics ([decision.md](../../rebranding/decision.md#answered-on-2026-11-28)). That is a name on a line, not an appearance.

---

## For the illustrator

### What to draw

A blacksmith, friendly and solid, drawn simply enough to read at 32 pixels.

| Must | Must not |
| --- | --- |
| Read as a person at 32 px, in silhouette | Be an anvil, a hammer or a diamond with a face |
| Work in the app's colors: ink, the neutrals and amber | Use a gradient-heavy or 3D style that fights the flat interface |
| Work on a light page and on a near-black one | Depend on an outline that disappears in one theme |
| Work mirrored, for right-to-left languages | Hold anything that reads as a weapon |
| Look like the same character in every pose | Look like another product's mascot |
| Leave room for the amber to be the forge's glow | Put text inside the drawing. Text can't be translated there |

### Poses, in order of need

1. **Standing, at ease.** The default: empty states and the welcome.
2. **At work.** Hammer raised or striking. The start of a session, a milestone.
3. **Work done.** Hammer down, looking at the piece. The end of a session.
4. **Looking around.** The 404 page.

### What to deliver

- First, a few rough directions for his age, build and look. The brief leaves those to the illustrator, and the owner picks one before any pose is drawn.
- SVG, built from simple shapes, using the app's colors by name where possible.
- Each pose at a size that works from 32 px to 240 px. A separate simple version for the smallest size is fine.
- A written transfer of all rights to the owner. A mascot that is only licensed can't be registered or changed.

### Accessibility

- Where Klopo is decoration, the image has an empty `alt` and the text beside it says everything.
- Where he carries the message, the same message is in text.
- Any movement respects `prefers-reduced-motion`, and nothing flashes.

---

## Draw or hire

The owner's decision on 2026-11-28: the diamond is drawn in SVG now, and Klopo comes later.

A character is harder than a mark. It needs consistent proportions across poses, and an amateur character costs a brand more than no character. So the recommendation is to hire an illustrator when there is a budget, with this brief and a fixed price for the four poses. [marketing.md](../../marketing.md) has the notes on hiring through Upwork and Fiverr. The budget comes after sign-up opens (decided 2026-12-23), and nothing is spent until then.

---

## Answered on 2026-12-23

| Question | The owner's answer |
| --- | --- |
| Is Klopo "he"? | Yes |
| His age, build and look | The illustrator proposes a few rough directions, and the owner picks one |
| "Tú" in `es-419`, for Klopo and for the app | Yes, for both ([i18n.md](../../i18n.md)) |
| Does he have a line on the dashboard every day? | No. Only at the moments in "Where he appears", so each one means something |
| When is there a budget for the art? | After sign-up opens |
