import type { JSX } from "react"
import { RotateCcw } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { ShortcutHint } from "./ShortcutHint"
import { firstPressOnly, useShortcutKeys } from "./use-shortcut-keys"

const messages = {
  flip: "Show answer",
} as const

/** Turns a flip card over once the learner has thought of the answer (#245). Enter or Space does it too. */
export function FlipButton({ onFlip }: { onFlip: () => void }): JSX.Element {
  useShortcutKeys({ Enter: onFlip, " ": onFlip })

  return (
    <Button
      variant="cta"
      size="touch-xl"
      className="gap-2.5 rounded-xl text-base font-semibold"
      aria-keyshortcuts="Enter Space"
      onKeyDown={firstPressOnly}
      onClick={onFlip}
    >
      <RotateCcw aria-hidden="true" className="size-5" />
      {messages.flip}
      <ShortcutHint />
    </Button>
  )
}
