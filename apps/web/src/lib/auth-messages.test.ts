import { describe, expect, it } from "vitest"

import { refusalMessage } from "./auth-messages"

describe("refusalMessage", () => {
  it("has copy for a code the API sends", () => {
    expect(refusalMessage("INVALID_EMAIL")).toBe("Enter a valid email address.")
  })

  it("answers a sentence for any text a link can put in `?error=`", () => {
    const fallback = refusalMessage("no-such-code")

    for (const code of [
      "__proto__",
      "constructor",
      "toString",
      "hasOwnProperty",
      "",
    ]) {
      expect(refusalMessage(code)).toBe(fallback)
    }
  })
})
