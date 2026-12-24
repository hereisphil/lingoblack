import { z } from "zod"

import { cardSchema } from "../content/card"
import { courseSchema } from "../content/course"
import { idSchema } from "../content/id"
import { mnemonicSchema } from "../content/mnemonic"
import { studyCardSchema } from "./study"

/** How many words `GET /api/catalog/:courseId` shows as a sample. */
export const SAMPLE_WORD_COUNT = 5

/**
 * A published course as the catalog lists it (#174). Drafts never appear,
 * so every course here has a description.
 */
export const catalogCourseSchema = courseSchema.extend({
  /** A sentence or two, in the course's `answerLanguage`. */
  description: z.string().min(1),
  wordCount: z.int().nonnegative(),
  /** Whether the course is on the viewer's dashboard. */
  added: z.boolean(),
  /**
   * The course this one comes after, in the same language, or `null`. The
   * dashboard suggests this one once that one is finished (#179).
   */
  follows: idSchema.nullable(),
})

export type CatalogCourse = z.infer<typeof catalogCourseSchema>

/** `GET /api/catalog`: every published course, by title. */
export const catalogResponseSchema = z.object({
  courses: z.array(catalogCourseSchema),
})

export type CatalogResponse = z.infer<typeof catalogResponseSchema>

/** The path params of `GET /api/catalog/:courseId`. */
export const catalogParamsSchema = z.object({
  courseId: idSchema,
})

export type CatalogParams = z.infer<typeof catalogParamsSchema>

/**
 * A word's most upvoted story, without its author or votes: its text, and its picture when it has
 * one. The course page shows the text under each sample word (#212).
 */
export const sampleMnemonicSchema = mnemonicSchema.pick({
  contentLocale: true,
  story: true,
  image: true,
})

export type SampleMnemonic = z.infer<typeof sampleMnemonicSchema>

/**
 * One of a course's first words, for anyone: a `Card` with one story and no progress. The overview
 * previews it, and it is all a learn session needs to teach the word to a visitor (#385).
 */
export const sampleWordSchema = cardSchema
  .pick({
    cardId: true,
    term: true,
    partOfSpeech: true,
    gender: true,
    answers: true,
    phonetic: true,
    example: true,
    meaningImage: true,
    ignoreCase: true,
  })
  .extend({
    /** `null` while the word has no story. */
    mnemonic: sampleMnemonicSchema.nullable(),
    /** As on a study card: the course's other words with this word's first meaning (#247). */
    sameMeaning: studyCardSchema.shape.sameMeaning,
  })

export type SampleWord = z.infer<typeof sampleWordSchema>

/**
 * The first sample word's story as text, with the word it belongs to. Sign-up shows
 * it beside the form (#293).
 */
export const sampleStorySchema = sampleMnemonicSchema
  .omit({ image: true })
  .extend({ cardId: idSchema })

export type SampleStory = z.infer<typeof sampleStorySchema>

/**
 * `GET /api/catalog/:courseId`: one published course's overview, with where
 * its words came from and the first few of them.
 */
export const catalogCourseDetailSchema = catalogCourseSchema.extend({
  /** UTC ISO 8601: when the catalog started listing it. */
  publishedAt: z.iso.datetime(),
  /** Who wrote the words, or the dataset they came from. */
  source: z.string().min(1),
  /** As learners see it: `CC BY-SA 4.0`, `All rights reserved`. */
  license: z.string().min(1),
  /** The credit line the license asks for, or `null` when it asks for none. */
  attribution: z.string().min(1).nullable(),
  /** The course's first words, in the order a learner meets them. */
  sampleWords: z.array(sampleWordSchema).max(SAMPLE_WORD_COUNT),
  /** The first sample word's most upvoted story, or `null` while it has none. */
  firstStory: sampleStorySchema.nullable(),
})

export type CatalogCourseDetail = z.infer<typeof catalogCourseDetailSchema>
