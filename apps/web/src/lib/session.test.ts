import { QueryClient } from "@tanstack/react-query"
import { afterEach, describe, expect, it, vi } from "vitest"

import { rememberAddress, rememberedAddress } from "./confirm-email"
import { LEARNER_STORAGE_KEYS } from "./learner-storage"
import { coursesQuery, sessionQuery, type Viewer } from "./queries"
import {
  courseIdOf,
  endSession,
  followLearner,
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
      // First answers this account took and couldn't save yet (#387).
      [LEARNER_STORAGE_KEYS.firstAnswers, '{"courseId":"spanish"}'],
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

describe("followLearner", () => {
  const ana: Viewer = {
    id: "usr_01",
    displayName: "Ana",
    email: "ana@example.com",
    plan: "free",
    uiLocale: "en",
    joinedAt: "2026-11-20T15:00:00.000Z",
  }
  const bea: Viewer = { ...ana, id: "usr_02", displayName: "Bea" }

  /** A tab signed in as Ana, with her courses cached. */
  function tab(): { queryClient: QueryClient; onChange: () => void } {
    const queryClient = new QueryClient()
    const onChange = vi.fn<() => void>()
    followLearner(queryClient, onChange)
    queryClient.setQueryData(sessionQuery.queryKey, ana)
    queryClient.setQueryData(coursesQuery.queryKey, [])
    return { queryClient, onChange }
  }

  const cached = (queryClient: QueryClient): unknown =>
    queryClient.getQueryData(coursesQuery.queryKey)

  it("does nothing for the first answer, or the same learner again", () => {
    const { queryClient, onChange } = tab()

    const again: Viewer = { ...ana }
    queryClient.setQueryData(sessionQuery.queryKey, again)

    expect(onChange).not.toHaveBeenCalled()
    expect(cached(queryClient)).toEqual([])
  })

  it("keeps a rename: the learner is the same", () => {
    const { queryClient, onChange } = tab()

    const renamed: Viewer = { ...ana, displayName: "Ana María" }
    queryClient.setQueryData(sessionQuery.queryKey, renamed)

    expect(onChange).not.toHaveBeenCalled()
    expect(cached(queryClient)).toEqual([])
  })

  it("forgets the last learner when the session answers another", () => {
    const { queryClient, onChange } = tab()

    queryClient.setQueryData(sessionQuery.queryKey, bea)

    expect(onChange).toHaveBeenCalledOnce()
    expect(cached(queryClient)).toBeUndefined()
    expect(queryClient.getQueryData(sessionQuery.queryKey)).toEqual(bea)
  })

  it("forgets the last learner when the session answers no one", () => {
    const { queryClient, onChange } = tab()

    queryClient.setQueryData(sessionQuery.queryKey, null)

    expect(onChange).toHaveBeenCalledOnce()
    expect(cached(queryClient)).toBeUndefined()
  })

  it("leaves a sign-out made in this tab to its caller", () => {
    const { queryClient, onChange } = tab()

    endSession(queryClient)

    expect(onChange).not.toHaveBeenCalled()
    expect(cached(queryClient)).toBeUndefined()
  })

  it("follows a later sign-in from another tab after a sign-out here", () => {
    const { queryClient, onChange } = tab()
    endSession(queryClient)

    queryClient.setQueryData(sessionQuery.queryKey, bea)

    expect(onChange).toHaveBeenCalledOnce()
  })

  it("stops when asked", () => {
    const queryClient = new QueryClient()
    const onChange = vi.fn<() => void>()
    const stop = followLearner(queryClient, onChange)
    queryClient.setQueryData(sessionQuery.queryKey, ana)

    stop()
    queryClient.setQueryData(sessionQuery.queryKey, bea)

    expect(onChange).not.toHaveBeenCalled()
  })
})
