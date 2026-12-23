import type { JSX } from "react"
import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"
import { ShortcutHint } from "./ShortcutHint"
import { firstPressOnly, useShortcutKeys } from "./use-shortcut-keys"

/** Options this short sit two to a row on a phone too, so all four fit above the fold at 375 x 667. */
const SHORT_OPTION_LETTERS = 12

const messages = {
  // Names the options for screen readers: the card's instruction above asks the question.
  label: "Answers to choose from",
} as const

type ChoiceOptionsProps = {
  /** In the order shown, the answer among them (`choiceOptions`). */
  options: readonly string[]
  /** BCP 47 tag the options are written in: `exerciseLanguage`. */
  language: string
  onChoose: (option: string) => void
}

/**
 * A choice card's options (#137): pick the meaning, or the word. Keys 1 to 4 pick too. All alike
 * and none amber, so no option looks like the expected one.
 */
export function ChoiceOptions({
  options,
  language,
  onChoose,
}: ChoiceOptionsProps): JSX.Element {
  useShortcutKeys(
    Object.fromEntries(
      options.map((option, index) => [
        String(index + 1),
        () => {
          onChoose(option)
        },
      ])
    )
  )

  const short = options.every(
    (option) => Array.from(option).length <= SHORT_OPTION_LETTERS
  )

  return (
    <div
      role="group"
      aria-label={messages.label}
      className={cn("grid gap-3 @xl:grid-cols-2", short && "grid-cols-2")}
    >
      {options.map((option, index) => {
        const digit = String(index + 1)
        return (
          <Button
            key={option}
            variant="outline"
            size="touch-lg"
            // Long phrases wrap inside the button; with a mouse, the end padding keeps them clear of the key hint.
            className="relative justify-start rounded-xl bg-card ps-5 pe-5 text-start font-semibold text-pretty shadow-sm hover:-translate-y-0.5 hover:border-primary/40 hover:bg-card hover:text-primary hover:shadow-md active:shadow-sm motion-reduce:transition-none motion-reduce:hover:translate-y-0 pointer-fine:pe-10"
            aria-keyshortcuts={digit}
            onKeyDown={firstPressOnly}
            onClick={() => {
              onChoose(option)
            }}
          >
            <span lang={language} className="min-w-0 wrap-break-word">
              {option}
            </span>
            <ShortcutHint shortcut={digit} />
          </Button>
        )
      })}
    </div>
  )
}
