import type { JSX } from "react"
import { cn } from "@workspace/ui/lib/utils"

const messages = {
  enterKey: "Enter",
} as const

/**
 * A button's shortcut key, shown on hover or keyboard focus and only with a mouse or trackpad.
 * Absolutely placed so the label never shifts: the button needs `relative`.
 */
export function ShortcutHint({
  shortcut,
  placement = "inside",
}: {
  /** The key: a digit, or a letter like P. Left out, the key is Enter. */
  shortcut?: string | undefined
  /** `below` is for an icon button, which has no room for the key beside its icon. */
  placement?: "inside" | "below"
}): JSX.Element {
  return (
    <kbd
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute hidden rounded border border-border bg-muted px-1.5 py-0.5 font-sans text-sm font-medium text-muted-foreground opacity-0 transition-opacity group-hover/button:opacity-100 group-focus-visible/button:opacity-100 motion-reduce:transition-none pointer-fine:block",
        placement === "inside"
          ? "end-3"
          : "top-full left-1/2 mt-1 -translate-x-1/2"
      )}
    >
      {shortcut ?? messages.enterKey}
    </kbd>
  )
}
