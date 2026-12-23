import type { QueryClient } from "@tanstack/react-query"
import { track } from "./analytics"
import { refetchAfterFirstCourse, setCourseAdded } from "./queries"

/**
 * Adds the course a new account started from (#198), once it has a session (#175).
 * A failure still lets the learner in: the first saved review adds it too (#174).
 */
export async function addFirstCourse(
  queryClient: QueryClient,
  courseId: string
): Promise<void> {
  try {
    await setCourseAdded(courseId, true)
    // The list read before the course was added is empty (#362).
    await refetchAfterFirstCourse(queryClient)
  } catch {
    // The session's first review is the fallback.
  }
  track({ name: "course_added", properties: { course_id: courseId } })
}
