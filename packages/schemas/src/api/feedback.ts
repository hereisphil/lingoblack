import { z } from "zod"

import { idSchema } from "../content/id"

/** The longest feedback message a tester may send, in characters (#243). */
export const MAX_FEEDBACK_LENGTH = 2_000

/** The longest page path stored with a message. Longer ones are cut, not refused. */
export const MAX_FEEDBACK_PAGE_LENGTH = 512

/** "How's it going?": three faces, or no answer at all. */
export const feedbackMoodSchema = z.enum(["unhappy", "okay", "happy"])

export type FeedbackMood = z.infer<typeof feedbackMoodSchema>

const TAB = 0x09
const LINE_FEED = 0x0a

function isControlCharacter(code: number): boolean {
  return code <= 0x1f || (code >= 0x7f && code <= 0x9f)
}

/**
 * Text with only what a person reads: every line end becomes a line feed, and
 * each other control character goes, except tab.
 */
export function plainText(text: string): string {
  return Array.from(text.replace(/\r\n?/g, "\n"))
    .filter((character) => {
      const code = character.codePointAt(0) ?? 0
      return code === TAB || code === LINE_FEED || !isControlCharacter(code)
    })
    .join("")
}

/**
 * `POST /api/feedback`. `page` is the path the tester was on. In a study
 * session, `courseId` and `cardId` name the course and the word on screen.
 */
export const submitFeedbackRequestSchema = z.object({
  // Made plain first, so a note with nothing to read in it counts as empty.
  message: z
    .string()
    .transform(plainText)
    .pipe(z.string().trim().min(1).max(MAX_FEEDBACK_LENGTH)),
  mood: feedbackMoodSchema.nullable().default(null),
  page: z
    .string()
    .startsWith("/")
    .transform((page) => plainText(page).slice(0, MAX_FEEDBACK_PAGE_LENGTH)),
  courseId: idSchema.nullable().default(null),
  cardId: idSchema.nullable().default(null),
})

export type SubmitFeedbackRequest = z.input<typeof submitFeedbackRequestSchema>

/** The answer to `POST /api/feedback`: the saved message's id. */
export const submitFeedbackResponseSchema = z.object({
  id: z.string(),
})

export type SubmitFeedbackResponse = z.infer<
  typeof submitFeedbackResponseSchema
>
