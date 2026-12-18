import { describe, expect, it } from "vitest"
import { outcomeChoices } from "../srs/outcome"
import { evaluateSpeech, MIN_SPEECH_CONFIDENCE } from "./speech"

describe("evaluateSpeech", () => {
  it("is exact when the recognizer heard the word", () => {
    expect(
      evaluateSpeech("perro", [{ transcript: "perro", confidence: 0.9 }], {
        language: "es",
      })
    ).toEqual({ verdict: "exact", matched: "perro" })
  })

  it("keeps the best guess, not only the first", () => {
    expect(
      evaluateSpeech(
        "perro",
        [
          { transcript: "pero", confidence: 0.8 },
          { transcript: "Perro.", confidence: 0.6 },
        ],
        { language: "es" }
      )
    ).toEqual({ verdict: "exact", matched: "perro" })
  })

  it("prefers the guess with fewer typos when none is exact", () => {
    expect(
      evaluateSpeech("ventana", [
        { transcript: "bentama" },
        { transcript: "ventena" },
      ])
    ).toMatchObject({ verdict: "near", reason: "typo", typos: 1 })
  })

  it("takes a homophone as near, as dictation does", () => {
    expect(
      evaluateSpeech("vert", [{ transcript: "verre" }], {
        homophones: ["verre", "vers"],
      })
    ).toMatchObject({ verdict: "near", reason: "other-word", matched: "verre" })
  })

  it("ignores guesses the recognizer wasn't sure of", () => {
    const unsure = MIN_SPEECH_CONFIDENCE - 0.1
    expect(
      evaluateSpeech("perro", [{ transcript: "perro", confidence: unsure }])
    ).toEqual({ verdict: "wrong" })
    expect(
      evaluateSpeech("perro", [{ transcript: "perro", confidence: unsure }], {
        minConfidence: 0.2,
      })
    ).toMatchObject({ verdict: "exact" })
  })

  it("trusts a guess with no confidence, or 0, as Safari gives", () => {
    expect(evaluateSpeech("perro", [{ transcript: "perro" }])).toMatchObject({
      verdict: "exact",
    })
    expect(
      evaluateSpeech("perro", [{ transcript: "perro", confidence: 0 }])
    ).toMatchObject({ verdict: "exact" })
  })

  it("is wrong when nothing was heard", () => {
    expect(evaluateSpeech("perro", [])).toEqual({ verdict: "wrong" })
    expect(evaluateSpeech("perro", [{ transcript: "  " }])).toEqual({
      verdict: "wrong",
    })
  })

  it("feeds the same Rating Mapper as a typed answer", () => {
    const heard = evaluateSpeech("perro", [{ transcript: "perro" }])
    expect(outcomeChoices(heard, "full")).toEqual(
      outcomeChoices({ verdict: "exact", matched: "perro" }, "full")
    )
  })
})
