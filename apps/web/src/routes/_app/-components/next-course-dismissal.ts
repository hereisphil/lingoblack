import { useSyncExternalStore } from "react"

import { LEARNER_STORAGE_KEYS } from "@/lib/learner-storage"

// The finished courses whose next-course invitation the learner set aside (#179).
// Kept in this browser until sign-out: it only quiets a suggestion, so losing it costs nothing.

const STORAGE_KEY = LEARNER_STORAGE_KEYS.nextCourseDismissed

const listeners = new Set<() => void>()
// Also kept here, for a browser that blocks storage: then it hides until reload.
const dismissedThisPage = new Set<string>()

function storedIds(): string[] {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]")
    return Array.isArray(ids)
      ? ids.filter((id): id is string => typeof id === "string")
      : []
  } catch {
    return []
  }
}

/** A string, so React compares snapshots by value. */
function snapshot(): string {
  return JSON.stringify([...storedIds(), ...dismissedThisPage])
}

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange)
  // Another tab setting it aside counts too.
  window.addEventListener("storage", onChange)
  return () => {
    listeners.delete(onChange)
    window.removeEventListener("storage", onChange)
  }
}

function dismiss(courseId: string): void {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([...new Set([...storedIds(), courseId])])
    )
  } catch {
    // Storage can be blocked (private windows, strict settings).
    dismissedThisPage.add(courseId)
  }
  for (const listener of listeners) listener()
}

/** Whether the invitation after `courseId` was set aside, and how to set it aside. */
export function useNextCourseDismissed(
  courseId: string
): [dismissed: boolean, dismiss: () => void] {
  const ids = useSyncExternalStore(subscribe, snapshot, () => "[]")
  return [
    (JSON.parse(ids) as string[]).includes(courseId),
    () => {
      dismiss(courseId)
    },
  ]
}
