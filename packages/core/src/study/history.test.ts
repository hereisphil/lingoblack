import { describe, expect, it, vi } from "vitest"
import {
  DAILY_GOAL_WORDS,
  daysOfStudy,
  localDate,
  newWordsStartedOn,
  historyWindows,
  retentionStart,
  todayWindowStart,
  shiftDate,
  summarizeHistory,
  type CardSighting,
  type FirstSighting,
} from "./history"

describe("localDate", () => {
  it("builds one formatter per time zone, not one per call (#182)", () => {
    const zones = ["Pacific/Chatham", "Asia/Kathmandu"]
    // The first call per zone builds its formatter, whichever test ran before this one.
    for (const zone of zones) localDate(new Date(Date.UTC(2026, 10, 15)), zone)

    const built = vi.spyOn(Intl, "DateTimeFormat")
    try {
      for (let minute = 0; minute < 50; minute += 1) {
        for (const zone of zones) {
          localDate(new Date(Date.UTC(2026, 10, 15, 0, minute)), zone)
        }
      }

      expect(built).not.toHaveBeenCalled()
    } finally {
      built.mockRestore()
    }
  })

  // 03:30 UTC on 15 November is still the 14th in Mexico City (UTC-6).
  const instant = new Date("2026-11-15T03:30:00.000Z")

  it("is the calendar date where the learner is", () => {
    expect(localDate(instant, "UTC")).toBe("2026-11-15")
    expect(localDate(instant, "America/Mexico_City")).toBe("2026-11-14")
    expect(localDate(instant, "Asia/Tokyo")).toBe("2026-11-15")
  })

  it("handles zones with half-hour offsets", () => {
    // India is UTC+5:30: 18:29 UTC is 23:59 local, 18:30 is the next day.
    expect(localDate(new Date("2026-11-14T18:29:00Z"), "Asia/Kolkata")).toBe(
      "2026-11-14"
    )
    expect(localDate(new Date("2026-11-14T18:30:00Z"), "Asia/Kolkata")).toBe(
      "2026-11-15"
    )
  })
})

describe("shiftDate", () => {
  it("crosses months, years and leap days", () => {
    expect(shiftDate("2026-11-30", 1)).toBe("2026-12-01")
    expect(shiftDate("2027-01-01", -1)).toBe("2026-12-31")
    expect(shiftDate("2028-03-01", -1)).toBe("2028-02-29")
  })
})

describe("daysOfStudy (docs/product.md, Days of study)", () => {
  const today = "2026-11-15"
  const days = (...ago: number[]): string[] =>
    ago.map((n) => shiftDate(today, -n))

  it("is zero with no study", () => {
    expect(daysOfStudy([], today)).toBe(0)
  })

  it("counts any day with study, today included", () => {
    expect(daysOfStudy(days(0, 1, 2), today)).toBe(3)
  })

  it("never treats today as a miss before it ends", () => {
    expect(daysOfStudy(days(1, 2, 3), today)).toBe(3)
  })

  it("forgives one day off, and does not count it", () => {
    expect(daysOfStudy(days(0, 2, 3), today)).toBe(3)
    expect(daysOfStudy(days(0, 2, 4, 6), today)).toBe(4)
  })

  it("ends at two days off in a row", () => {
    expect(daysOfStudy(days(0, 1, 4, 5, 6), today)).toBe(2)
  })

  it("ends when yesterday and the day before were both off", () => {
    expect(daysOfStudy(days(3, 4), today)).toBe(0)
  })

  it("forgives yesterday while today is still open", () => {
    expect(daysOfStudy(days(2, 3), today)).toBe(2)
  })

  it("does not care about order or repeats", () => {
    expect(daysOfStudy([...days(2, 0, 1), ...days(1)], today)).toBe(3)
  })
})

describe("newWordsStartedOn", () => {
  it("counts first sightings today, by course, once per word", () => {
    const sighting = (
      cardId: string,
      courseId: string,
      reviewedAt: string
    ): FirstSighting => ({ cardId, courseId, reviewedAt })

    const started = newWordsStartedOn(
      [
        sighting("es-1", "es", "2026-11-15T15:00:00Z"),
        sighting("es-1", "es", "2026-11-15T15:05:00Z"),
        sighting("es-2", "es", "2026-11-15T16:00:00Z"),
        sighting("fr-1", "fr", "2026-11-15T17:00:00Z"),
        // Yesterday in Mexico City, though the 15th in UTC.
        sighting("es-3", "es", "2026-11-15T03:00:00Z"),
      ],
      "2026-11-15",
      "America/Mexico_City"
    )

    expect(Object.fromEntries(started)).toEqual({ es: 2, fr: 1 })
  })
})

describe("retentionStart", () => {
  it("is exactly 30 days before now", () => {
    expect(retentionStart(new Date("2026-11-15T18:00:00.000Z"))).toEqual(
      new Date("2026-10-16T18:00:00.000Z")
    )
  })
})

describe("historyWindows", () => {
  const now = new Date("2026-11-15T18:00:00.000Z")

  it("starts the week 8 days back and the month 33, a day to spare for time zones", () => {
    expect(historyWindows(now).seen).toEqual(
      new Date("2026-11-07T18:00:00.000Z")
    )
    expect(historyWindows(now).firstSightings).toEqual(
      new Date("2026-10-13T18:00:00.000Z")
    )
  })

  it("starts recalls where reviews remembered starts", () => {
    expect(historyWindows(now).recalls).toEqual(retentionStart(now))
  })

  it("starts today's first sightings two days back", () => {
    expect(todayWindowStart(now)).toEqual(new Date("2026-11-13T18:00:00.000Z"))
  })
})

describe("summarizeHistory", () => {
  const now = new Date("2026-11-15T18:00:00.000Z")
  const timeZone = "America/Mexico_City"
  const sighting = (cardId: string, reviewedAt: string): CardSighting => ({
    cardId,
    reviewedAt,
  })
  const none = {
    seen: [],
    firstSightings: [],
    recalls: { recalls: 0, remembered: 0 },
    studyDates: [],
    now,
    timeZone,
  }

  it("starts empty for a new learner", () => {
    expect(summarizeHistory(none)).toEqual({
      dailyGoal: DAILY_GOAL_WORDS,
      days: [
        { date: "2026-11-09", wordsStudied: 0 },
        { date: "2026-11-10", wordsStudied: 0 },
        { date: "2026-11-11", wordsStudied: 0 },
        { date: "2026-11-12", wordsStudied: 0 },
        { date: "2026-11-13", wordsStudied: 0 },
        { date: "2026-11-14", wordsStudied: 0 },
        { date: "2026-11-15", wordsStudied: 0 },
      ],
      daysOfStudy: 0,
      retentionPercent: null,
      newWordsThisMonth: 0,
    })
  })

  it("counts different words per local day, a repeat once", () => {
    const { days } = summarizeHistory({
      ...none,
      seen: [
        sighting("a", "2026-11-15T16:00:00Z"),
        sighting("a", "2026-11-15T16:15:00Z"),
        sighting("b", "2026-11-15T16:00:00Z"),
        // 02:00 UTC on the 15th is 20:00 on the 14th in Mexico City.
        sighting("c", "2026-11-15T02:00:00Z"),
        // Before the week: left out.
        sighting("d", "2026-11-01T16:00:00Z"),
      ],
    })

    expect(days.at(-1)).toEqual({ date: "2026-11-15", wordsStudied: 2 })
    expect(days.at(-2)).toEqual({ date: "2026-11-14", wordsStudied: 1 })
    expect(days.reduce((sum, day) => sum + day.wordsStudied, 0)).toBe(3)
  })

  it("turns recall counts into a whole percent", () => {
    const percent = (recalls: number, remembered: number): number | null =>
      summarizeHistory({ ...none, recalls: { recalls, remembered } })
        .retentionPercent

    expect(percent(4, 3)).toBe(75)
    expect(percent(3, 2)).toBe(67)
    expect(percent(0, 0)).toBeNull()
  })

  it("counts words met for the first time this local month", () => {
    const { newWordsThisMonth } = summarizeHistory({
      ...none,
      firstSightings: [
        sighting("a", "2026-11-02T16:00:00Z"),
        sighting("b", "2026-11-10T16:00:00Z"),
        // 1 November, 03:00 UTC is still 31 October in Mexico City.
        sighting("c", "2026-11-01T03:00:00Z"),
      ],
    })

    expect(newWordsThisMonth).toBe(2)
  })

  it("passes the study dates to days of study, from the local today", () => {
    const { daysOfStudy: count } = summarizeHistory({
      ...none,
      // 03:00 UTC on the 16th is still the 15th in Mexico City.
      now: new Date("2026-11-16T03:00:00.000Z"),
      studyDates: ["2026-11-13", "2026-11-12"],
    })

    // From the 15th, the 14th is the one day off forgiven. From the 16th it would be 0.
    expect(count).toBe(2)
  })
})
