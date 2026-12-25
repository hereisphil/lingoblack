import { describe, expect, it } from "vitest"
import { FACTS_CHECKED, sharedAnswerLanguage } from "./at-a-glance"

describe("sharedAnswerLanguage", () => {
  it("names the language when every course answers in it", () => {
    expect(
      sharedAnswerLanguage([{ answerLanguage: "en" }, { answerLanguage: "en" }])
    ).toBe("en")
  })

  it("is null when the courses answer in different languages", () => {
    expect(
      sharedAnswerLanguage([{ answerLanguage: "en" }, { answerLanguage: "es" }])
    ).toBeNull()
  })

  it("is null with no courses", () => {
    expect(sharedAnswerLanguage([])).toBeNull()
  })
})

describe("FACTS_CHECKED", () => {
  it("is a real calendar day, not in the future", () => {
    expect(FACTS_CHECKED).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    const checked = new Date(FACTS_CHECKED)
    expect(Number.isNaN(checked.getTime())).toBe(false)
    expect(checked.getTime()).toBeLessThanOrEqual(Date.now())
  })
})
