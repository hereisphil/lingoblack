import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useReducer,
  useRef,
  type JSX,
} from "react"
import { flushSync } from "react-dom"
import { ArrowRight, Keyboard } from "lucide-react"
import {
  answerFieldReducer,
  startAnswerField,
  type AnswerFieldEvent,
} from "@workspace/core/keyboard/answer-field-reducer"
import { heldVariants } from "@workspace/schemas/locale/accent-characters"
import { keyboardLayout } from "@workspace/schemas/locale/keyboard-layouts"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { cn } from "@workspace/ui/lib/utils"
import { useFormatters } from "@/lib/formatters"
import { opensPhoneKeyboard } from "@/lib/phone-keyboard"
import { AccentBar } from "./AccentBar"
import { HeldVariants, heldVariantsHint } from "./HeldVariants"
import { promptIds } from "./prompt-ids"
import { ScriptKeyboard } from "./ScriptKeyboard"
import { useKeyboardTop } from "./use-keyboard-top"

/** How long the field and accent bar are kept above a phone's keyboard as it slides up. */
const KEYBOARD_SETTLE_MS = 1000
/** How long the keyboard's measures stay still before the page scrolls. */
const KEYBOARD_QUIET_MS = 200

const messages = {
  label: "Your answer",
  // Short enough for a phone next to Submit; the card already asks for the meaning.
  placeholder: "Type in {language}…",
  submit: "Submit",
  hint: "Press Enter to submit",
  // Opens and closes the full keyboard for an alphabet an English keyboard lacks (#147).
  keyboard: "{language} keyboard",
} as const

type AnswerFormProps = {
  /** BCP 47 tag the learner types in. */
  answerLanguage: string
  /** Called with the trimmed answer; never with a blank one. */
  onSubmit: (answer: string) => void
}

/** Edits that come from a key on screen, at the field's selection, which then places the caret. */
type KeyEdit =
  | { type: "INSERT"; text: string }
  | { type: "BACKSPACE" }
  | { type: "CHOOSE"; variant: string }

/**
 * The answer field, with keys for what a keyboard lacks: docs/product-ux.md, "On-screen keyboard"
 * (#247, #147). Checked by the Evaluator. Mount one per card: it takes focus, except on a phone.
 */
export function AnswerForm({
  answerLanguage,
  onSubmit,
}: AnswerFormProps): JSX.Element {
  const { format, languageName } = useFormatters()
  const inputId = useId()
  const hintId = useId()
  const keyboardId = useId()
  const layout = keyboardLayout(answerLanguage)
  const [field, dispatch] = useReducer(
    answerFieldReducer,
    // A full keyboard starts open: a learner of Russian may have no Russian keyboard of their own.
    layout === null ? "hidden" : "lower",
    startAnswerField
  )
  const answer = field.value.trim()
  const inputRef = useRef<HTMLInputElement | null>(null)
  // Set by an on-screen key, so the caret moves only after one, never mid-word in an input method.
  const placeCaret = useRef(false)
  const keyboardTop = useKeyboardTop()
  // Takes focus as a typing card appears, so the learner can answer at once; on a phone they tap
  // the field first. Stable, so React calls it once per mount. No scrolling: the session does that.
  const focusOnMount = useCallback((input: HTMLInputElement | null) => {
    inputRef.current = input
    if (input === null || opensPhoneKeyboard(input)) return
    input.focus({ preventScroll: true })
  }, [])

  useLayoutEffect(() => {
    const input = inputRef.current
    if (!placeCaret.current || input === null) return
    placeCaret.current = false
    // A key reached with Tab took focus; the learner carries on typing in the field.
    if (!opensPhoneKeyboard(input)) input.focus({ preventScroll: true })
    input.setSelectionRange(field.caret, field.caret)
  }, [field])

  const barRef = useRef<HTMLDivElement | null>(null)
  // When a phone's keyboard came up. iOS settles over several measures, then the learner scrolls.
  const keyboardSince = useRef<number | null>(null)
  useEffect(() => {
    if (keyboardTop === null) {
      keyboardSince.current = null
      return
    }
    keyboardSince.current ??= performance.now()
    if (performance.now() - keyboardSince.current > KEYBOARD_SETTLE_MS) return
    // Once the measures stop: a scroll made mid-slide can't be taken back.
    const timer = setTimeout(() => {
      const input = inputRef.current
      const bar = barRef.current
      const viewport = window.visualViewport
      if (input === null || bar === null || viewport === null) return
      // A phone scrolls only the field above its keyboard; the accent bar under it comes too,
      // in reach of the thumbs. Never so far that the field leaves the top.
      const below = bar.getBoundingClientRect().bottom + 8 - keyboardTop
      const room = input.getBoundingClientRect().top - viewport.offsetTop - 8
      const scroll = Math.min(below, room)
      if (scroll > 0) window.scrollBy({ top: scroll })
      // A short card has nothing left to scroll. This moves the view itself, where the browser
      // didn't: it does so for a tap in the field, not for the keyboard button's focus.
      if (input.getBoundingClientRect().bottom > keyboardTop) {
        input.scrollIntoView({ block: "center" })
      }
    }, KEYBOARD_QUIET_MS)
    return () => {
      clearTimeout(timer)
    }
  }, [keyboardTop])

  function edit(change: KeyEdit): void {
    const input = inputRef.current
    if (input === null) return
    const start = input.selectionStart ?? field.value.length
    const end = input.selectionEnd ?? start
    const compose = layout?.composesHangul === true
    placeCaret.current = true
    dispatch({ ...change, start, end, compose } as AnswerFieldEvent)
  }

  const held = field.held
  const keyboardOpen = layout !== null && field.keyboard !== "hidden"
  return (
    <form
      // No double-tap zoom: iOS Safari would drop a tap that comes quickly after another.
      className="flex touch-manipulation flex-col gap-3 rounded-xl border border-border bg-card p-5 sm:p-6"
      onSubmit={(event) => {
        event.preventDefault()
        if (answer !== "") {
          onSubmit(answer)
        }
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <label
          htmlFor={inputId}
          className="text-sm font-semibold text-foreground"
        >
          {messages.label}
        </label>
        {/* Above the field: under it, iOS Safari's address pill covers it with the phone's keyboard up. */}
        {layout === null ? null : (
          <Button
            type="button"
            variant="ghost"
            size="touch"
            aria-expanded={keyboardOpen}
            aria-controls={keyboardId}
            onMouseDown={(event) => {
              event.preventDefault()
            }}
            onClick={() => {
              // Rendered at once, so the field has its new inputmode before it takes focus.
              flushSync(() => {
                dispatch({ type: "TOGGLE_KEYBOARD" })
              })
              if (!keyboardOpen) return
              // iOS brings its keyboard up only for a focus made in a tap, not the one at mount.
              inputRef.current?.blur()
              inputRef.current?.focus({ preventScroll: true })
            }}
          >
            <Keyboard aria-hidden="true" className="size-4" />
            {format(messages.keyboard, {
              language: languageName(answerLanguage),
            })}
          </Button>
        )}
      </div>
      <div className="flex gap-2">
        <Input
          id={inputId}
          ref={focusOnMount}
          // `lang` sets the spell-check and keyboard language for what the learner types.
          lang={answerLanguage}
          value={field.value}
          onChange={(event) => {
            dispatch({
              type: "CHANGE",
              value: event.target.value,
              caret: event.target.selectionStart ?? event.target.value.length,
            })
          }}
          onKeyDown={(event) => {
            if (held.status === "holding") {
              const variant = /^[1-9]$/.test(event.key)
                ? held.variants[Number(event.key) - 1]
                : undefined
              if (variant !== undefined) {
                event.preventDefault()
                edit({ type: "CHOOSE", variant })
                return
              }
              if (event.key === "Escape") {
                // Closes the letters only, never the session.
                event.preventDefault()
                event.stopPropagation()
                dispatch({ type: "RELEASE" })
                return
              }
              if (event.key !== held.key) dispatch({ type: "RELEASE" })
            }
            // A held key repeats. Where it has accents, they show instead.
            if (event.repeat && !event.metaKey && !event.ctrlKey) {
              const variants = heldVariants(answerLanguage, event.key)
              if (variants.length > 0) {
                event.preventDefault()
                dispatch({ type: "HOLD", key: event.key, variants })
              }
            }
          }}
          onBlur={() => {
            dispatch({ type: "RELEASE" })
          }}
          // The language alone: the question names the region, and a phone's field is short.
          placeholder={format(messages.placeholder, {
            language: languageName(new Intl.Locale(answerLanguage).language),
          })}
          // Focus lands here first, so screen readers also read the question and the term.
          aria-describedby={`${promptIds.instruction} ${promptIds.term} ${hintId}`}
          // Autocorrect would "fix" the very mistakes the Evaluator should see.
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="done"
          // With the keys on screen, a phone keeps its own keyboard away: one keyboard at a time.
          inputMode={keyboardOpen ? "none" : undefined}
          className="h-12 rounded-lg px-3.5 text-base text-ellipsis md:text-base"
        />
        <Button
          type="submit"
          disabled={answer === ""}
          size="touch-lg"
          className="shrink-0 px-4 font-semibold sm:px-5"
        >
          {messages.submit}
          <ArrowRight aria-hidden="true" className="size-4" />
        </Button>
      </div>
      {held.status === "holding" ? (
        <HeldVariants
          language={answerLanguage}
          variants={held.variants}
          onChoose={(variant) => {
            edit({ type: "CHOOSE", variant })
          }}
        />
      ) : null}
      <p role="status" className="sr-only">
        {held.status === "holding" ? (
          <>
            <span lang={answerLanguage}>{held.variants.join(", ")}</span>
            {`. ${heldVariantsHint}`}
          </>
        ) : null}
      </p>
      <div ref={barRef}>
        <AccentBar
          language={answerLanguage}
          onInsert={(text) => {
            edit({ type: "INSERT", text })
          }}
        />
      </div>
      {layout === null ? null : (
        // Stays mounted, so it eases open and shut instead of jumping. Shut, it is `invisible`:
        // out of the tab order and unread. The margin takes back the form's gap above it.
        <div
          className={cn(
            "grid transition-[grid-template-rows,margin,opacity,visibility] duration-200 ease-out motion-reduce:transition-none",
            keyboardOpen
              ? "grid-rows-[1fr]"
              : "invisible -mt-3 grid-rows-[0fr] opacity-0"
          )}
        >
          {/* Clipped top to bottom only: on a phone the keys reach past the card's sides. */}
          <div className="min-h-0 overflow-y-clip">
            <ScriptKeyboard
              id={keyboardId}
              label={format(messages.keyboard, {
                language: languageName(answerLanguage),
              })}
              layout={layout}
              language={answerLanguage}
              shifted={field.keyboard === "upper"}
              onKey={(text) => {
                edit({ type: "INSERT", text })
              }}
              onBackspace={() => {
                edit({ type: "BACKSPACE" })
              }}
              onShift={() => {
                dispatch({ type: "SHIFT" })
              }}
            />
          </div>
        </div>
      )}
      {/* Only shown with a mouse or trackpad: touch keyboards have their own submit key. Still read to screen readers. */}
      <p
        id={hintId}
        className="hidden text-base text-muted-foreground pointer-fine:block"
      >
        {messages.hint}
      </p>
    </form>
  )
}
