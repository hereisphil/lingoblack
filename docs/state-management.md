# State management

**Status:** decided (2026-10, [#121](https://github.com/hereisphil/lingoblack/issues/121)).  
**Related:** [roadmap.md](./roadmap.md) · [architecture.md](./architecture.md) · [mobile.md](./mobile.md) · [dx-tooling.md](./dx-tooling.md)  
**Enforced by:** `.cursor/rules/react-state.mdc` (agent guidance) and `lingoblack/no-use-state-sprawl` in `@workspace/eslint-config/react` (lint, runs in Lefthook and `verify.yml`).

This document records *why* LingoBlack routes React state the way it does. The short, always-on version agents read while coding is the Cursor rule.

---

## Decision

1. **Every piece of client state has a designated owner** (table below). Picking the owner comes before writing a hook.
2. **`useReducer` with a discriminated union is the default** for anything with a lifecycle or for two or more values that change together.
3. **`useState` is allowed for exactly one uncoupled primitive per component** — a toggle, a single controlled input. The second `useState` in a component is a lint error.
4. **Pure transitions live in `packages/core`** with Vitest coverage, next to the FSRS wrapper (`packages/core/README.md`, #132). `apps/web` adds only the React wrapper.
5. **`use-effect-reducer` is not installed.** A timer or a sound that belongs to what is on screen is an Effect keyed on that, with a cleanup (#134). The library waits for a one-shot effect of a transition, and for its `exec.replace` bug (useEffectReducer#51) to be fixed (see [When to install `use-effect-reducer`](#when-to-install-use-effect-reducer)).

### State-owner table

| Kind of state | Owner | Rejected alternative |
| --- | --- | --- |
| Data from the API — courses, cards, review history, viewer | **TanStack Query** (`useQuery`, `useMutation`, optimistic updates) | `useState` + `useEffect(fetch)`; hand-rolled `isLoading` / `isError` / `data` |
| Shareable or bookmarkable — card index, course filters, active tab | **TanStack Router** search params (validated, typed) | mirroring the URL into component state |
| Lifecycle or coupled values — study session, grading dock, form submission | **`useReducer`** + discriminated union on `status` | several `useState` booleans |
| A timer or sound that belongs to what is on screen: Speed Review's countdown, a card's word | An Effect keyed on the card's showing, whose cleanup stops it (`useSpeedCountdown`, `CardPrompt`) | a timer started in a click handler and cleared by hand |
| A one-shot effect of a transition — persist from inside it | `useReducer` **+ `use-effect-reducer`** (`exec` in the reducer), once installed | set a flag in the reducer, watch it with `useEffect` |
| One uncoupled primitive — `isOpen`, one input | **`useState`** | a reducer for a boolean (ceremony, no gain) |
| Cross-cutting app context — theme, viewer session | React context providing a *reducer-shaped* value (`{ state, dispatch }` or a small typed API) | global store libraries (Redux, Zustand) — nothing in Phase 1 needs one |

---

## Why

### The failure mode we are designing against

Left to defaults, both agents and humans reach for `useState` and chain it with `useEffect`. On anything with a lifecycle that produces three predictable problems:

- **Boolean soup / impossible states.** `isRevealed`, `isGraded`, `isComplete`, `isPlayingAudio` as independent booleans. Nothing stops `isRevealed && isComplete`, and every component that reads them has to re-derive what "phase" the UI is in.
- **Synchronisation cascades.** `useEffect(() => { if (isGraded) setIsRevealed(false) }, [isGraded])` — effects that exist only to keep one piece of state consistent with another. Race conditions, stale closures, extra renders.
- **Scattered transitions.** The logic for "what happens when the learner grades a card" is smeared across click handlers, instead of living in one place that can be read and tested.

A reducer separates *what happened* (`{ type: "GRADE", grade: "pass" }`) from *how state responds*, and a discriminated union makes the invalid combinations unrepresentable in the type system.

### Why this fits LingoBlack unusually well

- **SRS grading is a pure transition.** `@workspace/core`'s `applyOutcome(progress, outcome, now)` wraps `ts-fsrs` as a pure `CardProgress → CardProgress` transition with Vitest coverage. The study-session reducer is the same idea one level up, and its `RESOLVE` branch calls it — never raw `ts-fsrs` from UI.
- **The study flow is a state machine.** The states are known: prompt → typing/listening test → answer reveal → graded → next card or session complete. Issues #48, #49, #51 build exactly this. Deciding the shape *before* those land is far cheaper than refactoring after.
- **Shareable with mobile.** [architecture.md](./architecture.md) says *share domain, not DOM*. A pure session reducer in `packages/core` is reusable by the Phase 4 React Native app and by the API. `useState` scattered across web components is not.
- **The other owners already exist.** TanStack Query and Router search params are in [architecture.md](./architecture.md#the-stack-and-why). This decision does not add a state library; it writes down which existing tool owns what.

### Why lint, not only a rule

Matt Pocock's framing ("pit of success" → "black hole of success"): a prose rule is a social contract, and agents do not feel the friction that would make a human respect it. The lint rule makes the wrong shape *fail*, on every commit (Lefthook) and every PR (`verify.yml`), with the error message pointing back here. The Cursor rule explains the intent; ESLint removes the option.

---

## The pit (what makes the right thing the easy thing)

| Layer | Mechanism | Where |
| --- | --- | --- |
| Lint | `lingoblack/no-use-state-sprawl`: max one `useState` per component/hook; `useState({ a, b })` with 2+ keys is also an error | `packages/eslint-config/rules/no-use-state-sprawl.js`, on by default in `react.js` |
| Lint | `react-hooks/exhaustive-deps` → `error`; React Compiler rules (`set-state-in-effect`, `set-state-in-render`, `purity`, `refs`) already `error` via `recommended` | `packages/eslint-config/react.js` |
| Tests | Reducers in `packages/core` ship with a `.test.ts` covering every event from every `status` | `packages/core` (Vitest lives there for domain — intentional pull) |
| Types | `status`-discriminated unions; exhaustive `switch` on `state.status` then `event.type` | reducer files |
| Agent rule | `.cursor/rules/react-state.mdc` (always-on): owner table, reducer shape, do-not list | `.cursor/rules/` |
| Reference | The study-session reducer (#132) is the copy-from example | `packages/core/src/study/session-reducer.ts` |

### Exempt zones (opt-out, not opt-in)

The shared `react` config turns the rule **on everywhere** so new route groups and future apps inherit it. Consumers opt out explicitly, with a comment saying why:

| Zone | Why exempt | Revisit |
| --- | --- | --- |
| `packages/ui/**` | shadcn / Base UI primitives manage their own internal open/focus state | Never (library code) |
| `apps/web/src/routes/_marketing/**` | Presentational state only; `Nav.tsx`'s phone menu uses `menuReducer` from `packages/core` (#123) | If marketing grows interactive flows |

`apps/web/src/routes/_app/**` and `apps/web/src/components/**` are **not** exempt. That is where the product lives.

---

## Reducer conventions

```ts
// packages/core/src/study/session-reducer.ts (abridged — see the file for the full version)
export function sessionReducer<T extends SessionCard>(
  state: SessionState<T>,
  event: SessionEvent
): SessionState<T> {
  switch (state.status) {
    case "prompt":
      switch (event.type) {
        case "SUBMIT":
          return {
            status: "answered",
            queue: state.queue,
            finished: state.finished,
            reviews: state.reviews,
            answer: event.answer,
            evaluation: evaluateAnswer(state.queue[0].answers, event.answer),
            elapsedMs: cappedOrNull(event.elapsedMs),
          }
        case "REVEAL":
          return { /* same, with answer and evaluation null */ }
        default:
          return state
      }
    case "answered":
      // Applies the outcome via the Rating Mapper; a missed card goes to the back of the queue.
      return event.type === "RESOLVE" ? resolve(state, event) : state
    case "complete":
      return event.type === "RESTART" ? startSession(state.finished) : state
  }
}
```

```tsx
// apps/web/src/routes/_session/-components/SessionWorkspace.tsx — thin wrapper, no logic
const [session, dispatch] = useReducer(sessionReducer, cards, startSession)

<Button onClick={() => dispatch({ type: "RESOLVE", outcome: "got_it", now: new Date() })}>
  {messages.gotIt}
</Button>
```

Rules of thumb:

- **Discriminate on `status`.** Each variant carries only the data valid in that phase (`evaluation` exists only in `answered`).
- **Events are `{ type: "UPPER_SNAKE", ...payload }`.** Components dispatch; they never compute next state.
- **Unknown `status × event` combinations return `state` unchanged** — and have a test asserting that.
- **Derive, don't store.** The current card is `queue[0]`, `total = finished.length + queue.length`, and the outcome choices come from `outcomeChoices(evaluation)` — all computed in render, not kept in state.
- **No React in `packages/core`.** The reducer file imports nothing from `react`. The hook call lives in `apps/web`.
- **Server cache stays in TanStack Query.** A session reducer holds the *in-flight session*; the persisted review history is a query. Persisting a grade is a mutation the component (or, later, a reducer effect) calls.

### How the study session talks to the API (#112)

| Data | Owner | Where |
| --- | --- | --- |
| The dashboard's courses | `useSuspenseQuery(coursesQuery)`, loaded first by the route's `loader` | `apps/web/src/lib/queries.ts`, `routes/_app/dashboard.tsx` |
| A session's cards | `queryClient.fetchQuery(studySessionQuery(...))` in the route's `loader`, always fresh | `routes/_session/study/$courseId.tsx` |
| The session itself | `useReducer(sessionReducer)` from `@workspace/core`, started from those cards | same |
| Saving reviews | `useMutation` in `useSaveReviews`, which watches `session.reviews` | `routes/_session/-components/use-save-reviews.ts` |

The reducer stays pure: it collects `reviews` and knows nothing about the network. `useSaveReviews` keeps the server in step with that list, sending each review once it is settled and remembering which are saved. Each review gets one `reviewId` for all its retries, so the API never counts it twice. After a save, the courses query is refreshed, so the dashboard is current by the time it opens.

That is an effect that syncs a list, not a side effect of one transition, so it does not meet the bar for `use-effect-reducer` below. A sync is idempotent: running it again sends nothing new. Install the library when a transition needs a one-shot effect, such as playing audio on reveal.

The cache belongs to one learner (#396). `followLearner` in `src/lib/session.ts` watches the session query: when it answers a different learner than before, or none, because another tab signed in or out, it drops every other query and the router loads the page again. `_app` keys its pages by the viewer's id, so a reducer or a form's state never outlives its learner. Rejected: clearing only where this tab signs in or out, which leaves an open tab with the last learner's data.

Every fetch goes through `src/lib/api.ts`, which checks the answer against its contract in `@workspace/schemas` and turns a failure into an `ApiError` with the API's code. Requests that fail with a network or server error are retried three times; a 4xx is not. An account change on the profile page (a passkey, Google, signing out the other devices) is never retried (#402): the refusal shows at once with its button beside it, and a retry would open the device's passkey prompt again. They share `authMutation` in `SignInSections.tsx`.

---

## When to install `use-effect-reducer`

[`use-effect-reducer`](https://github.com/davidkpiano/useEffectReducer) (David Khourshid) adds a third `exec` argument to a reducer so a side effect is declared *at the transition that causes it*, instead of setting a flag and watching it with `useEffect`. Effects run after React commits, get an `AbortSignal`, and `exec.replace()` cancels a previous instance.

**Status today:** not installed. `useReducer`, and Effects keyed on what is on screen, cover everything so far, Speed Review included (#134).

**Checked again for #239 (2026-12-02): still not the time.** A card now plays its term when it appears. That sound belongs to the card being on screen, not to a transition: `CardPrompt` plays it in an Effect keyed on the card's showing (the route counts each time a card comes up) and stops it in the cleanup, the way an Effect syncs with any outside system (`pronounceUnasked` in `apps/web/src/routes/_session/-components/pronunciation.ts`). The session reducer never knows about it. Install the library when a sound or timer must follow a transition rather than a card coming up: the listening test playing on `revealed` (#246), or an English to Spanish card playing its term only after the answer (#247).

**Checked again for #247 (2026-12-03): still not the time.** A production card plays its word only once the answer shows. That is still a sound tied to what is on screen: `CardPrompt` shows the word once the card is revealed, and its Effect plays the word whenever the word face is showing (`playable`). A missed word coming back shows the meaning again, so it stays quiet, and leaving the card cancels it in the cleanup. The reducer still knows nothing about sound. The listening test (#246) is the next one to check.

**Checked again for #134 (2026-12-11): not installed, by decision.** Speed Review's countdown was the case this section was waiting for: start a timer when a card enters `prompt`, cancel it on an answer or a pause, restart it for the next card, send `TIME_UP` when it runs out. The library was checked first, as #134 asked:

- **Still 0.8.0** (2026-10-28), the first release since 2020, one maintainer, `peer react >=18`.
- **Two open bugs land on exactly this use.** [useEffectReducer#51](https://github.com/davidkpiano/useEffectReducer/issues/51): a stop asked for with `exec.stop` or `exec.replace` is dropped when it is reduced before the hook's internal flush in the same render, so the old and the new effect keep running side by side. That is the stale timer firing on the next card that #134 set out to rule out. [useEffectReducer#52](https://github.com/davidkpiano/useEffectReducer/issues/52): every dispatch re-renders, even when the reducer returns the same state, and the session reducer returns the same state for every event it ignores, such as a shortcut key on the wrong card.
- **XState** is still heavier than the problem.

What #134 did instead:

- **The pure transitions are in core**, tested from every status: `TIME_UP` turns a `prompt` card over as missed, `PAUSE` keeps the state it paused whole in `{ status: "paused", resume }`, and `RESUME` gives it back. The reducer ignores `TIME_UP` anywhere but `prompt` and every event but `RESUME` while paused.
- **The countdown belongs to the card waiting for its answer**, as #239's sound belongs to the card on screen. `useSpeedCountdown` is one Effect keyed on the showing and on whether it runs (a Speed Review card in `prompt`, not paused). Its cleanup clears the timer, and React runs it before the next card's Effect, StrictMode's remount included, so one card's timer can never fire on the next. A resume starts a new timer with what is left on the session's clock, which stops while paused.
- **Blur-on-pause is not an effect at all.** It is rendered from `status === "paused"`. Pausing when the learner leaves is a `visibilitychange` and `blur` listener, as §5 of the rule allows.

Install the library when a transition needs a one-shot effect that can't be put as "while this state lasts, keep that running", such as persisting from inside a transition, and check useEffectReducer#51 is fixed first.

**Install it (`bun add use-effect-reducer@<version>` in `apps/web`, pinned exact) the first time any of these appears:**

- Play the audio clip when the listening test enters `revealed`, if it can't be an Effect on the face that shows.
- Auto-advance to the next card N seconds after `GRADE`, if it can't be an Effect keyed on that card.
- Persist a grade via a TanStack Query mutation *from inside the transition* rather than from the click handler.
- Any `useEffect(() => { if (state.status === "x") doSideEffect() }, [state.status])` — that line is the signal.

**How to use it when the time comes:**

- Keep the pure transition in `packages/core` unchanged.
- The `apps/web` wrapper reducer calls the core reducer and adds `exec({ type: "playAudio", src })` calls; effect implementations go in the `effects` map passed to `useEffectReducer`.
- TanStack Query still owns the server cache — effects *call* `mutate`, they do not re-implement loading/error.

**Why not now, and the risk to watch:** v0.8.0 (2026-10-28) is the first release since 2020; it is 0.x with one maintainer, ~25 KB unpacked, `peer react >=18`, and explicitly handles React 19 `<Activity>` / StrictMode remounts. Pin exact, keep usage behind the "transition needs an effect" bar, and swapping it (for XState, or inlining the few hundred lines) stays cheap. XState itself is deliberately not adopted in Phase 1 — heavier than the problem.

---

## Existing code and migration

The decision applies **going forward**. Existing components are not refactored for ideology.

| File | Today | Decision |
| --- | --- | --- |
| `routes/_marketing/-components/Nav.tsx` | `useReducer(menuReducer)` (`closed` / `open` / `closing`) + two `useEffect`s | **Changed in #123.** The menu fades out before it leaves the page, so it has a lifecycle: a reducer, not a toggle. The panel's `transitionend` sends `FADED_OUT` from a handler. The effects are DOM sync (focus trap, scroll lock), not state sync. |
| `components/theme-provider.tsx` | one `useState` (the learner's choice) + `useSyncExternalStore` (the device's light or dark setting) + two `useEffect`s (apply the class to `<html>`, follow other tabs) | **Keep.** The device setting lives outside React, so `useSyncExternalStore` reads it instead of a second `useState` kept in sync by an effect. The resolved theme is derived, not stored. (#151) |
| `routes/_auth/signin.tsx` | `useAuthForm` over `createFormReducer` from `@workspace/core/form/form-reducer` | **Migrated at #108.** See below. |

### Auth forms: migrated at Better Auth (#108)

`signin.tsx` had four coupled `useState` calls and an `_auth/**` lint exemption while the form was disabled in prototype mode (#110). Both are gone.

- **The machine is in core.** `createFormReducer(validate)` in `packages/core/src/form/form-reducer.ts`: `status: "idle" | "submitting" | "error" | "success"`, with events `FIELD_CHANGED`, `SUBMITTED`, `SUBMIT_SUCCEEDED` and `SUBMIT_FAILED`. Its test covers every event from every status. It holds no copy: field messages come from the Zod schema the app passes in, and a refusal is the server's code.
- **Validation runs inside `SUBMITTED`.** The app wraps a schema with `validateWith(signInSchema)`. An invalid form stays `idle` with `fieldErrors`. A valid one becomes `submitting`.
- **The request starts in the submit handler, not in an effect.** `useAuthForm` (`src/lib/use-auth-form.ts`, shared by the auth forms and the profile page) calls the pure reducer to learn what this submit does, dispatches the same event, and sends only when the next status is `submitting`. Nothing watches `status` in a `useEffect`, so there is no flag pattern and no need for `use-effect-reducer` here.
- **A second submit is a no-op.** While `submitting`, the reducer returns the same state, and the hook sends nothing.

---

## Rejected alternatives

| Option | Why not |
| --- | --- |
| Ban `useState` entirely (lint on every file) | Ceremony for a single toggle and for shadcn internals with zero architectural gain. The *value* is discriminated unions and named events, not the hook's name. |
| Prose rule only, no lint | A social contract agents do not feel. Lint makes the wrong shape fail on every commit and PR. |
| Install `use-effect-reducer` now | Nothing in `MS 1`–`MS 2` needs transition-triggered effects. Adding a 0.x dependency speculatively is the opposite of the "pit". |
| XState / a global store | Heavier than Phase 1's problem; TanStack Query already owns the server cache. Revisit if the session machine outgrows a reducer. |
| A form library (TanStack Form, react-hook-form) for `signin.tsx` | One form today. Reconsider at #108 if the reducer gets unwieldy; the reducer shape is still the baseline. |

---

## Related rules

- `.cursor/rules/react-state.mdc` — the always-on summary agents read while coding
- `.cursor/rules/lingoblack-stack.mdc` — stack conventions; its State section points here
- `.cursor/rules/architecture-guardrails.mdc` — `packages/core` stays free of React/DOM/RN
