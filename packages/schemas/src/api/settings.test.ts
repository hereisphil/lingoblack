import { describe, expect, it } from "vitest"

import {
  DEFAULT_LEARNER_SETTINGS,
  DESIRED_RETENTION_CHOICES,
  GRADING_MODE_CHOICES,
  learnerSettingsSchema,
  MAX_STRICT_SPELLING_LANGUAGES,
  strictSpellingSchema,
  updateLearnerSettingsRequestSchema,
} from "./settings"

describe("updateLearnerSettingsRequestSchema", () => {
  it.each([5, 10, 15, 20])("accepts %i new words a day", (n) => {
    const body = { ...DEFAULT_LEARNER_SETTINGS, newWordsPerDay: n }
    expect(updateLearnerSettingsRequestSchema.parse(body)).toEqual(body)
  })

  it.each(GRADING_MODE_CHOICES)("accepts grading mode %s (#133)", (mode) => {
    const body = { ...DEFAULT_LEARNER_SETTINGS, gradingMode: mode }
    expect(updateLearnerSettingsRequestSchema.parse(body)).toEqual(body)
  })

  it.each(DESIRED_RETENTION_CHOICES)(
    "accepts a desired retention of %d (#133)",
    (desiredRetention) => {
      const body = { ...DEFAULT_LEARNER_SETTINGS, desiredRetention }
      expect(updateLearnerSettingsRequestSchema.parse(body)).toEqual(body)
    }
  )

  it("accepts the learner the page showed them for (#396)", () => {
    const body = { ...DEFAULT_LEARNER_SETTINGS, learnerId: "usr_01" }
    expect(updateLearnerSettingsRequestSchema.parse(body)).toEqual(body)
  })

  it.each(["", "u".repeat(65), 1, null])(
    "refuses %s as that learner",
    (learnerId) => {
      expect(
        updateLearnerSettingsRequestSchema.safeParse({
          ...DEFAULT_LEARNER_SETTINGS,
          learnerId,
        }).success
      ).toBe(false)
    }
  )

  it.each(["anki", "", null])("refuses grading mode %s", (gradingMode) => {
    expect(
      updateLearnerSettingsRequestSchema.safeParse({
        ...DEFAULT_LEARNER_SETTINGS,
        gradingMode,
      }).success
    ).toBe(false)
  })

  it.each([0.8, 0.86, 1, 90, "0.9", null])(
    "refuses a desired retention of %s",
    (desiredRetention) => {
      expect(
        updateLearnerSettingsRequestSchema.safeParse({
          ...DEFAULT_LEARNER_SETTINGS,
          desiredRetention,
        }).success
      ).toBe(false)
    }
  )

  it("refuses the settings from before #133, which lack grading", () => {
    expect(
      updateLearnerSettingsRequestSchema.safeParse({
        newWordsPerDay: 10,
        autoPlay: true,
        classroomMode: false,
      }).success
    ).toBe(false)
  })

  it.each([0, 1, 7, 12, 25, 100, -5, 10.5, "10", null])(
    "refuses %s new words a day",
    (newWordsPerDay) => {
      expect(
        updateLearnerSettingsRequestSchema.safeParse({
          ...DEFAULT_LEARNER_SETTINGS,
          newWordsPerDay,
        }).success
      ).toBe(false)
    }
  )

  it.each(["true", 1, null, undefined])("refuses autoPlay %s", (autoPlay) => {
    expect(
      updateLearnerSettingsRequestSchema.safeParse({
        ...DEFAULT_LEARNER_SETTINGS,
        autoPlay,
        classroomMode: false,
      }).success
    ).toBe(false)
  })

  it.each(["true", 1, null, undefined])(
    "refuses classroomMode %s (#134)",
    (classroomMode) => {
      expect(
        updateLearnerSettingsRequestSchema.safeParse({
          ...DEFAULT_LEARNER_SETTINGS,
          classroomMode,
        }).success
      ).toBe(false)
    }
  )

  it("refuses a body with only one setting", () => {
    expect(
      updateLearnerSettingsRequestSchema.safeParse({ newWordsPerDay: 5 })
        .success
    ).toBe(false)
  })

  it("refuses a key it does not know", () => {
    expect(
      updateLearnerSettingsRequestSchema.safeParse({
        ...DEFAULT_LEARNER_SETTINGS,
        dailyGoal: 100,
      }).success
    ).toBe(false)
  })
})

describe("DEFAULT_LEARNER_SETTINGS", () => {
  it("is 10 new words a day, words playing on their own, Classroom mode off, graded as before #133", () => {
    expect(learnerSettingsSchema.parse(DEFAULT_LEARNER_SETTINGS)).toEqual({
      newWordsPerDay: 10,
      autoPlay: true,
      classroomMode: false,
      gradingMode: "assistive",
      desiredRetention: 0.9,
      showFsrsNames: false,
      strictSpelling: [],
    })
  })
})

describe("strictSpellingSchema (#147)", () => {
  it("takes language subtags, each once", () => {
    expect(strictSpellingSchema.parse(["es", "de", "haw"])).toEqual([
      "es",
      "de",
      "haw",
    ])
    expect(strictSpellingSchema.parse([])).toEqual([])
  })

  it.each([[["es-419"]], [["ES"]], [["english"]], [["es", "es"]], [[""]]])(
    "refuses %j",
    (languages) => {
      expect(strictSpellingSchema.safeParse(languages).success).toBe(false)
    }
  )

  it("refuses more languages than anyone studies at once", () => {
    const many = Array.from(
      { length: MAX_STRICT_SPELLING_LANGUAGES + 1 },
      (_, i) =>
        `a${String.fromCharCode(97 + (i % 26))}${String.fromCharCode(97 + Math.floor(i / 26))}`
    )
    expect(strictSpellingSchema.safeParse(many).success).toBe(false)
  })
})
