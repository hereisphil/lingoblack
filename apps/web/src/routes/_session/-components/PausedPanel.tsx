import type { JSX, Ref } from "react"
import { Play } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { Heading } from "@workspace/ui/components/heading"
import { Text } from "@workspace/ui/components/text"
import type { PauseWhenAway } from "./use-pause-when-away"
import { ShortcutHint } from "./ShortcutHint"
import { firstPressOnly } from "./use-shortcut-keys"

const messages = {
  heading: "Paused",
  // Never a scolding: a pause costs nothing, in any session.
  body: "The card is hidden and the clock is stopped. Take all the time you need.",
  // Why a session paused without the button being pressed.
  away: {
    tab: "Speed review pauses whenever you leave this tab.",
    window: "Classroom mode pauses whenever you leave this window.",
  },
  resume: "Resume",
  resumeKey: "P",
} as const

type PausedPanelProps = {
  /** What else pauses this session, so a pause the learner didn't ask for makes sense. */
  away: PauseWhenAway
  onResume: () => void
  /** Focus lands on Resume when the session pauses. */
  resumeRef: Ref<HTMLButtonElement>
}

/** Over the hidden card while the session is paused (#134). */
export function PausedPanel({
  away,
  onResume,
  resumeRef,
}: PausedPanelProps): JSX.Element {
  return (
    <section
      aria-labelledby="paused-heading"
      className="flex w-full max-w-md flex-col items-center gap-4 rounded-xl border border-border bg-card p-6 text-center shadow-lg sm:p-8"
    >
      <Heading id="paused-heading" level={2} size="3">
        {messages.heading}
      </Heading>
      <div className="flex flex-col gap-2">
        <Text>{messages.body}</Text>
        {away === "off" ? null : (
          <Text variant="muted">{messages.away[away]}</Text>
        )}
      </div>
      <Button
        ref={resumeRef}
        variant="cta"
        size="touch-xl"
        aria-keyshortcuts="P"
        onClick={onResume}
        onKeyDown={firstPressOnly}
        className="w-full gap-2 sm:w-auto sm:min-w-48"
      >
        <Play aria-hidden="true" />
        {messages.resume}
        <ShortcutHint shortcut={messages.resumeKey} />
      </Button>
    </section>
  )
}
