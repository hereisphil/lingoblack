import type { CourseSummary } from "@workspace/schemas/api/courses"
import type {
  SpellingStatsData,
  StudyHistoryData,
} from "@workspace/schemas/api/history"
import type { ReviewBudget } from "@workspace/schemas/srs/review"

/** A course from `GET /api/courses` (#112). Only a study session needs `answerLanguage`, so previews leave it out. */
export type DashboardCourse = Omit<CourseSummary, "answerLanguage">

export type DailyStudy = {
  /** Calendar date in the learner's time zone, "YYYY-MM-DD". */
  date: string
  /** Reviews plus first-time new cards. */
  cardsStudied: number
  /**
   * Nothing was left due and the new-card limit was used up by the end of
   * the day. Counts as meeting the goal. Today reads the live course counts.
   */
  cleared: boolean
}

export type ProgressTrendsData = {
  /** Reviews remembered over the last 30 days. `null` before any. */
  retentionPercent: number | null
  newCardsThisMonth: number
  /** Words typed in their language, by language, last 30 days (#147). Empty before any. */
  spelling: readonly SpellingStatsData[]
}

export type DashboardMetrics = {
  courses: readonly DashboardCourse[]
  dailyGoal: {
    /** Cards studied per day, reviews and new cards together. */
    target: number
    /** The last 7 days including today, oldest first. Missing days had no study. */
    days: readonly DailyStudy[]
  }
  /** Days of study, docs/product.md, "Days of study". */
  daysOfStudy: number
  progressTrends: ProgressTrendsData
  /** Reviews left today out of the API's daily budget (#231). */
  reviewBudget: ReviewBudget
}

/**
 * Courses from `GET /api/courses`, the rest from `GET /api/history` (the review log).
 * Past days are never `cleared`: the log can't tell yet. Today reads live course counts (`todayState`).
 */
export function metricsFromApi(
  courses: readonly DashboardCourse[],
  history: StudyHistoryData
): DashboardMetrics {
  return {
    courses,
    dailyGoal: {
      target: history.dailyGoal,
      days: history.days.map((day) => ({
        date: day.date,
        cardsStudied: day.wordsStudied,
        cleared: false,
      })),
    },
    daysOfStudy: history.daysOfStudy,
    progressTrends: {
      retentionPercent: history.retentionPercent,
      spelling: history.spelling,
      newCardsThisMonth: history.newWordsThisMonth,
    },
    reviewBudget: history.reviewBudget,
  }
}
