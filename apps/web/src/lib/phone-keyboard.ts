/**
 * Whether focusing this element from code would bring up a phone's keyboard. Browsers move a field
 * above the keyboard only when the learner taps it; focused from code, the keyboard covers it.
 */
export function opensPhoneKeyboard(element: Element): boolean {
  return (
    element instanceof HTMLInputElement &&
    // The app's own full keyboard is showing, so the phone keeps its own away (#147).
    element.inputMode !== "none" &&
    window.matchMedia("(pointer: coarse)").matches
  )
}
