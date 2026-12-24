import { useEffect, type JSX, type ReactNode } from "react"
import { leaveFocusMode } from "./use-focus-mode"

/** Distraction-free shell for a study session: no app sidebar, no marketing chrome. A learner's and a visitor's (#386). */
export function SessionShell({
  children,
}: {
  children: ReactNode
}): JSX.Element {
  // Focus mode (#290) lasts through the summary and "Learn 5 more", and ends with the session.
  useEffect(() => leaveFocusMode, [])

  return (
    <div className="flex min-h-dvh w-full flex-col bg-background">
      {children}
    </div>
  )
}
