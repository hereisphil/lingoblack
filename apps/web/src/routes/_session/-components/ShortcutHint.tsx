import type { JSX } from "react"
import { cn } from "@workspace/ui/lib/utils"

const messages = {
  enterKey: "Enter",
} as const

/**
 * A button's key, always shown with a mouse or trackpad and never on touch (#314). It takes the label's color, so it
 * reads on every button. Why it looks and sits as it does: docs/product-ux.md, "Keyboard shortcuts on screen".
 */
export function ShortcutHint({
  shortcut,
  placement = "inside",
}: {
  /** The key: a digit, or a letter like P. Left out, the key is Enter. */
  shortcut?: string | undefined
  /**
   * `outside` goes after an icon button, in a `relative` wrapper of the button's size, and adds no height.
   * `header` and `dock` leave the key out where it would squeeze the labels: a window under 768 px or under 480 px tall, a dock under 28rem.
   */
  placement?: "inside" | "outside" | "header" | "dock"
}): JSX.Element {
  return (
    <kbd
      aria-hidden="true"
      className={cn(
        "pointer-events-none hidden rounded border border-current/40 px-1.5 text-center font-sans text-sm font-semibold tabular-nums",
        placement === "header"
          ? "md:pointer-fine:block sideways:hidden"
          : placement === "dock"
            ? "justify-self-end @md:pointer-fine:block"
            : "pointer-fine:block",
        placement === "outside" &&
          "absolute start-full top-1/2 ms-2 -translate-y-1/2"
      )}
    >
      {shortcut ?? messages.enterKey}
    </kbd>
  )
}
