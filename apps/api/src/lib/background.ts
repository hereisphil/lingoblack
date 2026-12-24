import { AsyncLocalStorage } from "node:async_hooks"

import { loggable } from "./loggable"

type KeepAlive = (promise: Promise<unknown>) => void

type Scope = { keepAlive: KeepAlive; notes: Map<string, string> }

// The request's `waitUntil` and notes, for code that runs deep inside Better Auth.
const scope = new AsyncLocalStorage<Scope>()

/**
 * Runs `work` with `keepAlive` as the request's way to finish things after
 * its answer: `ctx.waitUntil` on Cloudflare, a list a test can wait on.
 */
export function withBackground<T>(keepAlive: KeepAlive, work: () => T): T {
  return scope.run({ keepAlive, notes: new Map() }, work)
}

/** Keeps `value` for the rest of this request, for a hook that can't see its body. */
export function noteForRequest(key: string, value: string): void {
  scope.getStore()?.notes.set(key, value)
}

/** What `noteForRequest` kept under `key` in this request, if anything. */
export function requestNote(key: string): string | undefined {
  return scope.getStore()?.notes.get(key)
}

/**
 * Finishes `task` after the answer goes out, so how long it takes never
 * shows in the answer's timing. A failure is logged, never thrown.
 */
export function later(task: Promise<unknown>, label: string): void {
  const logged = task.catch((error: unknown) => {
    console.error(`${label} failed`, loggable(error))
  })
  const store = scope.getStore()
  // Outside `withBackground` nothing keeps the Worker alive, so say so.
  if (store === undefined) console.warn(`${label} has no waitUntil`)
  store?.keepAlive(logged)
}
