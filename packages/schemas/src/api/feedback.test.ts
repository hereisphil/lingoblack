import { describe, expect, it } from "vitest"

import {
  MAX_FEEDBACK_LENGTH,
  MAX_FEEDBACK_PAGE_LENGTH,
  plainText,
  submitFeedbackRequestSchema,
} from "./feedback"

describe("plainText", () => {
  it.each([
    ["an escape", "one\u001b[2Atwo", "one[2Atwo"],
    ["a carriage return", "one\rtwo", "one\ntwo"],
    ["a Windows line end", "one\r\ntwo", "one\ntwo"],
    ["U+009B", "one\u009btwo", "onetwo"],
    ["a null and a delete", "one\u0000\u007ftwo", "onetwo"],
    ["the first and last of each range", "\u0001\u001f\u0080\u009f", ""],
  ])("takes out %s", (_name, typed, kept) => {
    expect(plainText(typed)).toBe(kept)
  })

  it("keeps tabs, line feeds, accents and emoji", () => {
    const typed = "¿Qué?\n\tça va 👍 \u00a0 ok"

    expect(plainText(typed)).toBe(typed)
  })
})

describe("submitFeedbackRequestSchema", () => {
  it("fills in no mood, course or word when they are left out", () => {
    expect(
      submitFeedbackRequestSchema.parse({ message: "Hi", page: "/dashboard" })
    ).toEqual({
      message: "Hi",
      mood: null,
      page: "/dashboard",
      courseId: null,
      cardId: null,
    })
  })

  it("cuts a very long page path instead of refusing the note", () => {
    const page = `/${"a".repeat(MAX_FEEDBACK_PAGE_LENGTH * 2)}`

    const parsed = submitFeedbackRequestSchema.parse({ message: "Hi", page })

    expect(parsed.page).toHaveLength(MAX_FEEDBACK_PAGE_LENGTH)
  })

  it("drops fields it does not know, such as who sent it", () => {
    const parsed = submitFeedbackRequestSchema.parse({
      message: "Hi",
      page: "/",
      userId: "someone-else",
    })

    expect(parsed).not.toHaveProperty("userId")
  })

  it("saves the message and the page as plain text", () => {
    const parsed = submitFeedbackRequestSchema.parse({
      message: "x\u001b7\u001b[2A\u001b[1G hello\u001b[K\u001b8\rbye\u009b",
      page: "/study/\u001b[2Aspanish\r\u009b",
    })

    expect(parsed.message).toBe("x7[2A[1G hello[K8\nbye")
    expect(parsed.page).toBe("/study/[2Aspanish\n")
  })

  it.each(["\u001b", "\r", "\u009b", " \u001b\r\u009b\u0000 "])(
    "refuses a note with nothing to read in it (%j)",
    (message) => {
      const result = submitFeedbackRequestSchema.safeParse({
        message,
        page: "/",
      })

      expect(result.success).toBe(false)
    }
  )

  it("counts the length after the message is made plain", () => {
    const message = `${"a".repeat(MAX_FEEDBACK_LENGTH)}\u001b\u009b`

    const parsed = submitFeedbackRequestSchema.parse({ message, page: "/" })

    expect(parsed.message).toHaveLength(MAX_FEEDBACK_LENGTH)
  })
})
