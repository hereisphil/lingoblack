import type { Strictness } from "@workspace/core/answer/evaluate"
import type { Grading } from "@workspace/core/srs/outcome"
import type { StudyMode } from "@workspace/core/study/course-progress"
import {
  startLearnSession,
  startSession,
  type SessionState,
} from "@workspace/core/study/session-reducer"
import type { LearnerSettings } from "@workspace/schemas/api/settings"
import type { Course } from "@workspace/schemas/content/course"
import { languageSubtag } from "@workspace/schemas/locale/language-tag"
import {
  withExercises,
  type ProgressCard,
  type SessionStudyCard,
} from "./study-cards"
import { hasVoiceFor } from "./voices"

/** What the loader hands a session. */
export type LoadedSession = {
  course: Course
  /** The session's cards from the API, in order, each with its progress. */
  cards: readonly ProgressCard[]
  /** Never-studied words the session leaves out. Only `learn` has any. */
  newLeft: number
  mode: StudyMode
  /** Speed Review (#134): each card has a countdown. */
  speed: boolean
}

/** How this session grades (#133): the learner's mode and retention, and the buttons' names. */
export type SessionGrading = Grading & {
  /** The outcome buttons read Again, Hard, Good and Easy. */
  readonly showFsrsNames: boolean
  /** Strict spelling (#147): the learner asked for it in this course's language. */
  readonly strictness: Strictness
}

/** The grading part of a learner's settings, for a course in `learningLanguage`. Read once, as the session loads. */
export function gradingOf(
  settings: LearnerSettings,
  learningLanguage: string
): SessionGrading {
  return {
    mode: settings.gradingMode,
    desiredRetention: settings.desiredRetention,
    showFsrsNames: settings.showFsrsNames,
    strictness: settings.strictSpelling.includes(
      languageSubtag(learningLanguage)
    )
      ? "strict"
      : "assistive",
  }
}

/** What the session header shows of the session. */
export type SessionView = {
  title: string
  /** Cards in the session queue when it started. */
  total: number
  completed: number
}

/**
 * Everything a session runs on. `loadedInputs` makes it from the loader's data and a dev `?preview=`
 * swaps parts of it (`previewInputs`), so the session below never asks which of the two it has.
 */
export type SessionInputs = {
  /** The first state. Read once, when the session mounts. */
  start: () => SessionState<SessionStudyCard>
  /** BCP 47 tag of the terms. */
  learningLanguage: string
  /** BCP 47 tag of the meanings. */
  answerLanguage: string
  newLeft: number
  /**
   * Where settled reviews go: to the API, or nowhere. `failed` sends none and shows the "didn't save" notice.
   * `limit-reached` and `limit-open` send none, and end at the daily limit (#231), before and after its reset.
   */
  reviews: "sent" | "kept" | "failed" | "limit-reached" | "limit-open"
  /** What the header shows, given what the session derives. */
  view: (derived: SessionView) => SessionView
  /** Focus mode (#290): follow the browser's full screen, or show its header without it. */
  focus: "browser" | "shown"
  /** Speed Review (#134): each card has a countdown, and running out turns it over as missed. */
  speed: boolean
  grading: SessionGrading
}

/** A real session: the API's cards with their saved progress. A learn session meets its new words before it tests them (#241). */
export function loadedInputs(
  { course, cards, newLeft, mode, speed }: LoadedSession,
  grading: SessionGrading
): SessionInputs {
  return {
    start: () => {
      const picked = withExercises(cards, {
        random: Math.random,
        audio: hasVoiceFor(course.learningLanguage),
        strict: grading.strictness === "strict",
        now: new Date(),
      })
      return mode === "learn"
        ? startLearnSession(picked, { random: Math.random })
        : startSession(picked)
    },
    learningLanguage: course.learningLanguage,
    answerLanguage: course.answerLanguage,
    newLeft,
    reviews: "sent",
    view: (derived) => derived,
    focus: "browser",
    grading,
    speed,
  }
}

/**
 * A visitor's first words (#386): the same learn session, on words the public catalog sent. No answer is
 * sent, since there is no account to save it to, and there is no more to offer until there is one.
 */
export function visitorInputs(
  loaded: LoadedSession,
  grading: SessionGrading
): SessionInputs {
  return { ...loadedInputs(loaded, grading), newLeft: 0, reviews: "kept" }
}
