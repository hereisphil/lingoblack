import type { CatalogCourse } from "@workspace/schemas/api/catalog"

/** "YYYY-MM-DD": the day the rows of At a glance were last read against the product (docs/aeo.md). */
export const FACTS_CHECKED = "2026-12-24"

/**
 * The one language every course's answers are in, or `null` when they differ
 * or there are no courses. Decides whether the row can say who the courses are for.
 */
export function sharedAnswerLanguage(
  courses: readonly Pick<CatalogCourse, "answerLanguage">[]
): string | null {
  const [first, ...rest] = courses.map((course) => course.answerLanguage)
  if (first === undefined) return null
  return rest.every((language) => language === first) ? first : null
}
