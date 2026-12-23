import {
  useEffect,
  useEffectEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react"

/** Enter and Space already act on these when they have focus. */
const CLICKABLE =
  "a[href], button, input, textarea, select, summary, [role='button'], [contenteditable='true']"
/** Any other key types into these. */
const TYPING = "input, textarea, select, [contenteditable='true']"
/** Open over the card: a key pressed in one is never about the card under it. */
const OVERLAY = "[role='dialog'], [role='alertdialog'], [role='menu']"

/**
 * What each key does, by `KeyboardEvent.key`: "Enter", " ", "1"… A key that must work while typing is
 * `Alt+` and its `KeyboardEvent.code`, "Alt+KeyR": with Option held, a Mac's `key` is the symbol it types.
 */
type Shortcuts = Readonly<Record<string, (() => void) | undefined>>

/** The shortcut's name for a key press, or null for a combination no shortcut uses. AltGr arrives with Ctrl, and is left alone. */
function shortcutName(event: KeyboardEvent): string | null {
  if (event.ctrlKey || event.metaKey || event.shiftKey) return null
  return event.altKey ? `Alt+${event.code}` : event.key
}

/**
 * Keys that act on the card from anywhere on the page. A focused control that uses the key itself
 * keeps it, so Enter still works on the mnemonic's arrows and digits still type in the answer field.
 */
export function useShortcutKeys(shortcuts: Shortcuts): void {
  const onKeyDown = useEffectEvent((event: KeyboardEvent): void => {
    const name = shortcutName(event)
    const action = name === null ? undefined : shortcuts[name]
    if (
      action === undefined ||
      event.defaultPrevented ||
      event.isComposing ||
      // A key held down from the last card must not act on this one.
      event.repeat
    ) {
      return
    }
    // With Alt the key types nothing a field wants, so it works there too.
    const keeps = event.altKey
      ? OVERLAY
      : event.key === "Enter" || event.key === " "
        ? `${CLICKABLE}, ${OVERLAY}`
        : `${TYPING}, ${OVERLAY}`
    if (
      event.target instanceof Element &&
      event.target.closest(keeps) !== null
    ) {
      return
    }
    event.preventDefault()
    action()
  })

  useEffect(() => {
    const listener = (event: KeyboardEvent): void => onKeyDown(event)
    window.addEventListener("keydown", listener)
    return () => {
      window.removeEventListener("keydown", listener)
    }
  }, [])
}

/** For a shortcut button's `onKeyDown`: a held key repeats a focused button's click, and only the first press counts. */
export function firstPressOnly(event: ReactKeyboardEvent): void {
  if (event.repeat && (event.key === "Enter" || event.key === " ")) {
    event.preventDefault()
  }
}
