import type { JSX } from "react"
import { ArrowRight } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { KnownButton } from "./KnownButton"
import { SessionDock } from "./SessionDock"
import { ShortcutHint } from "./ShortcutHint"
import { firstPressOnly, useShortcutKeys } from "./use-shortcut-keys"

const messages = {
  region: "Meet this word",
  next: "Next",
} as const

type MeetDockProps = {
  onNext: () => void
  /** Only for a word the learner has never reviewed (`canMarkKnown`). */
  onKnow?: (() => void) | undefined
}

/** The way on from a word being met (#241), sticky so Next stays on a phone's first screen. */
export function MeetDock({ onNext, onKnow }: MeetDockProps): JSX.Element {
  // Enter moves on, like the amber button.
  useShortcutKeys({ Enter: onNext })

  return (
    <SessionDock
      aria-label={messages.region}
      className="[:root:has(&)]:scroll-pb-32"
      // Next fills what "I already know it" leaves, so neither wraps at 360 px.
      rowClassName="items-center justify-end"
    >
      {onKnow === undefined ? null : <KnownButton onKnow={onKnow} />}
      <Button
        variant="cta"
        size="touch-xl"
        className="flex-1 rounded-xl px-5 text-base font-semibold sm:max-w-1/2"
        aria-keyshortcuts="Enter"
        onKeyDown={firstPressOnly}
        onClick={onNext}
      >
        {messages.next}
        <ArrowRight aria-hidden="true" className="rtl:rotate-180" />
        <ShortcutHint placement="dock" />
      </Button>
    </SessionDock>
  )
}
