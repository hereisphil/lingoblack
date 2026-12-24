import { QueryClient } from "@tanstack/react-query"
import { afterEach, describe, expect, it, vi } from "vitest"

import { rememberAddress, rememberedAddress } from "./confirm-email"
import { LEARNER_STORAGE_KEYS } from "./learner-storage"
import { sessionQuery } from "./queries"
import {
  courseIdOf,
  endSession,
  learnReturnPath,
  safeReturnPath,
} from "./session"

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("endSession", () => {
  it("clears what this browser kept for the learner, and nothing else", () => {
    const kept = new Map<string, string>([
      [LEARNER_STORAGE_KEYS.mnemonicChoice, '{"spanish-1":"m1"}'],
      [LEARNER_STORAGE_KEYS.nextCourseDismissed, '["spanish"]'],
      // What PostHog's SDK may keep for its toolbar (docs/analytics.md).
      ["_postHogToolbarParams", '{"token":"phc_test"}'],
      ["theme", "dark"],
    ])
    vi.stubGlobal("localStorage", {
      removeItem: (key: string) => kept.delete(key),
    })
    rememberAddress("ana@example.com")
    const queryClient = new QueryClient()
    queryClient.setQueryData(["courses"], [])

    endSession(queryClient)

    expect([...kept.keys()]).toEqual(["theme"])
    expect(rememberedAddress()).toBeNull()
    expect(queryClient.getQueryData(["courses"])).toBeUndefined()
    expect(queryClient.getQueryData(sessionQuery.queryKey)).toBeNull()
  })

  it("doesn't throw when storage is blocked", () => {
    vi.stubGlobal("localStorage", {
      removeItem: (): never => {
        throw new Error("blocked")
      },
    })

    expect(() => {
      endSession(new QueryClient())
    }).not.toThrow()
  })
})

describe("safeReturnPath", () => {
  it("keeps a path on this site", () => {
    expect(safeReturnPath("/dashboard")).toBe("/dashboard")
    expect(safeReturnPath("/study/japanese-kana?mode=learn")).toBe(
      "/study/japanese-kana?mode=learn"
    )
    expect(safeReturnPath("/courses/caf%C3%A9%09x")).toBe(
      "/courses/caf%C3%A9%09x"
    )
  })

  it("refuses anything that isn't a path", () => {
    expect(safeReturnPath(undefined)).toBeUndefined()
    expect(safeReturnPath(42)).toBeUndefined()
    expect(safeReturnPath("")).toBeUndefined()
    expect(safeReturnPath("https://example.com")).toBeUndefined()
    expect(safeReturnPath("dashboard")).toBeUndefined()
  })

  it("refuses another host", () => {
    expect(safeReturnPath("//example.com")).toBeUndefined()
    expect(safeReturnPath("/\\example.com")).toBeUndefined()
  })

  it("refuses a path whose dot segments resolve to another host", () => {
    for (const path of [
      "/.//example.com",
      "/x/..//example.com",
      "/./\\example.com",
      "/x/../\\example.com",
      "/%2e//example.com",
      "/x/%2E%2E//example.com",
    ]) {
      expect(safeReturnPath(path)).toBeUndefined()
    }
    expect(safeReturnPath("/courses/../dashboard")).toBe(
      "/courses/../dashboard"
    )
    expect(safeReturnPath("/study/a?next=//example.com")).toBe(
      "/study/a?next=//example.com"
    )
  })

  it("refuses control characters, which a URL parser drops", () => {
    for (const char of ["\t", "\n", "\r", "\u0000", "\u001f", "\u007f"]) {
      expect(safeReturnPath(`/${char}/example.com`)).toBeUndefined()
      expect(safeReturnPath(`/dashboard${char}`)).toBeUndefined()
    }
    // What the browser would make of the tab version.
    expect(new URL("/\t/example.com", "https://lingoblack.com").host).toBe(
      "example.com"
    )
  })

  it("refuses the sign-in and sign-up forms, which would loop", () => {
    expect(safeReturnPath("/signin")).toBeUndefined()
    expect(safeReturnPath("/signup?redirect=%2Fdashboard")).toBeUndefined()
    expect(safeReturnPath("/signin-help")).toBe("/signin-help")
  })
})

describe("learnReturnPath", () => {
  it("studies the course in learn mode", () => {
    expect(learnReturnPath("japanese-kana")).toBe(
      "/study/japanese-kana?mode=learn"
    )
  })

  it("encodes the id, so it stays one path segment and reads back", () => {
    for (const courseId of ["a/b", "../x", "a?b#c", "café"]) {
      const path = learnReturnPath(courseId)
      expect(path).toMatch(/^\/study\/[^/?#]+\?mode=learn$/)
      expect(safeReturnPath(path)).toBe(path)
      expect(courseIdOf(path)).toBe(courseId)
    }
  })
})
