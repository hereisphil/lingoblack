import { describe, expect, it } from "vitest"

import { confirmedPath } from "./confirm-email"

describe("confirmedPath", () => {
  it("lands on /email-confirmed, keeping where the learner was going", () => {
    expect(confirmedPath(undefined)).toBe("/email-confirmed")
    expect(confirmedPath("/study/japanese-kana?mode=learn")).toBe(
      "/email-confirmed?redirect=%2Fstudy%2Fjapanese-kana%3Fmode%3Dlearn"
    )
  })

  it("keeps a path that is the confirmed page already, as a sign-in from it sends", () => {
    const confirmed = confirmedPath("/study/japanese-kana?mode=learn")

    expect(confirmedPath(confirmed)).toBe(confirmed)
    expect(confirmedPath("/email-confirmed")).toBe("/email-confirmed")
    expect(confirmedPath("/email-confirmed-not")).toBe(
      "/email-confirmed?redirect=%2Femail-confirmed-not"
    )
  })
})
