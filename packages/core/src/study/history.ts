// Days are calendar days in the learner's time zone: 11 pm in Mexico City is
// still that day, though it is already tomorrow in UTC.

/** Words a day of study aims for. One goal for everyone until learners can set their own. */
export const DAILY_GOAL_WORDS = 50

/** How far back "reviews remembered" looks. */
export const RETENTION_WINDOW_DAYS = 30

/** The days the week view can show: today and the six before it. */
export const HISTORY_DAYS = 7

/**
 * A card the learner reviewed at an instant. The API sends one per card per
 * quarter hour, never one per review, so a heavy day stays small (#182).
 */
export type CardSighting = {
  readonly cardId: string
  /** UTC ISO 8601. */
  readonly reviewedAt: string
}

/** A card met for the first time, with its course. One per card. */
export type FirstSighting = CardSighting & { readonly courseId: string }

/** Reviews of words already met, and how many of them weren't missed. */
export type RecallCounts = {
  readonly recalls: number
  readonly remembered: number
}

const DAY_MS = 86_400_000

function daysBefore(now: Date, days: number): Date {
  return new Date(now.getTime() - days * DAY_MS)
}

export function retentionStart(now: Date): Date {
  return daysBefore(now, RETENTION_WINDOW_DAYS)
}

/**
 * Where each of `summarizeHistory`'s inputs must start. A day to spare for the widest
 * time-zone offsets: the week fits in 8 days, and a local month in 33.
 */
export function historyWindows(now: Date): {
  seen: Date
  firstSightings: Date
  recalls: Date
} {
  return {
    seen: daysBefore(now, HISTORY_DAYS + 1),
    firstSightings: daysBefore(now, 33),
    recalls: retentionStart(now),
  }
}

/** Where `newWordsStartedOn`'s first sightings must start: today, wherever the learner is, began after it. */
export function todayWindowStart(now: Date): Date {
  return daysBefore(now, 2)
}

export type StudyDay = {
  /** Calendar date where the learner is, "YYYY-MM-DD". */
  readonly date: string
  /** Different words studied or reviewed that day. A word seen twice counts once. */
  readonly wordsStudied: number
}

export type StudyHistory = {
  /** Words per day studied counts toward. */
  readonly dailyGoal: number
  /** Today and the six days before it, oldest first. */
  readonly days: readonly StudyDay[]
  /** docs/product.md, "Days of study". */
  readonly daysOfStudy: number
  /**
   * Reviews of words already met that were not missed, as a whole percent,
   * over the last 30 days. `null` with no such reviews yet.
   */
  readonly retentionPercent: number | null
  /** Different words met for the first time this calendar month. */
  readonly newWordsThisMonth: number
}

// Building a formatter costs far more than using one, so each zone gets one
// (#182). Zones are checked IANA names, so this holds a few hundred at most.
const dateFormats = new Map<string, Intl.DateTimeFormat>()

function dateFormat(timeZone: string): Intl.DateTimeFormat {
  let format = dateFormats.get(timeZone)
  if (format === undefined) {
    format = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
    dateFormats.set(timeZone, format)
  }
  return format
}

/** The calendar date of an instant in a time zone, "YYYY-MM-DD". */
export function localDate(instant: Date, timeZone: string): string {
  const parts = dateFormat(timeZone).formatToParts(instant)
  const part = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((p) => p.type === type)?.value ?? ""
  return `${part("year")}-${part("month")}-${part("day")}`
}

/** A "YYYY-MM-DD" date `days` later (or earlier, when negative). */
export function shiftDate(date: string, days: number): string {
  const [year = 0, month = 1, day = 1] = date.split("-").map(Number)
  return new Date(Date.UTC(year, month - 1, day + days))
    .toISOString()
    .slice(0, 10)
}

/**
 * Days of study (docs/product.md, "Days of study"), counting back from `today`: one day
 * off is forgiven but not counted, and a second in a row ends the count.
 */
export function daysOfStudy(
  studyDates: Iterable<string>,
  today: string
): number {
  const studied = new Set(studyDates)
  let earliest: string | null = null
  for (const date of studied) {
    if (earliest === null || date < earliest) earliest = date
  }
  if (earliest === null) return 0

  let count = 0
  let missedInARow = 0
  // "YYYY-MM-DD" strings sort in date order, so the walk stops at the first study day.
  for (let date = today; date >= earliest; date = shiftDate(date, -1)) {
    if (studied.has(date)) {
      count += 1
      missedInARow = 0
    } else if (date !== today) {
      // Today is skipped, not missed: it is not over yet.
      missedInARow += 1
      if (missedInARow === 2) break
    }
  }
  return count
}

/**
 * Words met for the first time on `date`, by course. The daily new-word
 * limit counts them, so a learner who started 10 today is offered no more.
 */
export function newWordsStartedOn(
  firstSightings: readonly FirstSighting[],
  date: string,
  timeZone: string
): Map<string, number> {
  const cardsByCourse = new Map<string, Set<string>>()
  for (const sighting of firstSightings) {
    if (localDate(new Date(sighting.reviewedAt), timeZone) !== date) continue
    const cards = cardsByCourse.get(sighting.courseId) ?? new Set<string>()
    cards.add(sighting.cardId)
    cardsByCourse.set(sighting.courseId, cards)
  }
  return new Map(
    [...cardsByCourse].map(([courseId, cards]) => [courseId, cards.size])
  )
}

/** `seen`, `firstSightings` and `recalls` start at `historyWindows(now)`. `studyDates` is every date, however old. */
export function summarizeHistory({
  seen,
  firstSightings,
  recalls,
  studyDates,
  now,
  timeZone,
}: {
  seen: readonly CardSighting[]
  firstSightings: readonly CardSighting[]
  recalls: RecallCounts
  studyDates: Iterable<string>
  now: Date
  timeZone: string
}): StudyHistory {
  const today = localDate(now, timeZone)
  const month = today.slice(0, 7)
  const firstDay = shiftDate(today, -(HISTORY_DAYS - 1))

  const wordsByDay = new Map<string, Set<string>>()
  for (const sighting of seen) {
    const date = localDate(new Date(sighting.reviewedAt), timeZone)
    if (date < firstDay || date > today) continue
    const words = wordsByDay.get(date) ?? new Set<string>()
    words.add(sighting.cardId)
    wordsByDay.set(date, words)
  }

  const newThisMonth = new Set<string>()
  for (const sighting of firstSightings) {
    const date = localDate(new Date(sighting.reviewedAt), timeZone)
    if (date.slice(0, 7) === month) newThisMonth.add(sighting.cardId)
  }

  return {
    dailyGoal: DAILY_GOAL_WORDS,
    days: Array.from({ length: HISTORY_DAYS }, (_, index) => {
      const date = shiftDate(firstDay, index)
      return { date, wordsStudied: wordsByDay.get(date)?.size ?? 0 }
    }),
    daysOfStudy: daysOfStudy(studyDates, today),
    retentionPercent:
      recalls.recalls === 0
        ? null
        : Math.round((recalls.remembered / recalls.recalls) * 100),
    newWordsThisMonth: newThisMonth.size,
  }
}
