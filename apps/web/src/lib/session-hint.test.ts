import { afterEach, describe, expect, it, vi } from "vitest"
import { rememberSignedIn, wasSignedIn } from "./session-hint"

function stubStorage(): Map<string, string> {
  const kept = new Map<string, string>()
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => kept.set(key, value),
    removeItem: (key: string) => kept.delete(key),
  })
  return kept
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("the signed-in hint", () => {
  it("is a visitor's on a first visit", () => {
    stubStorage()
    expect(wasSignedIn()).toBe(false)
  })

  it("remembers a learner, as a yes and nothing else", () => {
    const kept = stubStorage()
    rememberSignedIn(true)
    expect(wasSignedIn()).toBe(true)
    expect([...kept.values()]).toEqual(["1"])
  })

  it("leaves nothing behind once the learner signs out", () => {
    const kept = stubStorage()
    rememberSignedIn(true)
    rememberSignedIn(false)
    expect(wasSignedIn()).toBe(false)
    expect(kept.size).toBe(0)
  })

  it("is a visitor's when storage is blocked, and saving doesn't throw", () => {
    const blocked = (): never => {
      throw new Error("blocked")
    }
    vi.stubGlobal("localStorage", {
      getItem: blocked,
      setItem: blocked,
      removeItem: blocked,
    })
    expect(wasSignedIn()).toBe(false)
    expect(() => rememberSignedIn(true)).not.toThrow()
  })
})
