import {
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
  type JSX,
} from "react"
import { flushSync } from "react-dom"
import {
  Link,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router"
import { canMarkKnown, type Grading } from "@workspace/core/srs/outcome"
import { extraNewCards } from "@workspace/core/study/course-progress"
import { exerciseLanguage, exerciseKind } from "@workspace/core/study/exercise"
import {
  sessionAttempt,
  sessionCounts,
  sessionReducer,
  type PausableState,
  type SessionEvent,
  type SessionReview,
  type SessionState,
} from "@workspace/core/study/session-reducer"
import { speedReviewMs } from "@workspace/core/study/timing"
import { Button, buttonVariants } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"
import { Heading } from "@workspace/ui/components/heading"
import { Text } from "@workspace/ui/components/text"
import { opensPhoneKeyboard } from "@/lib/phone-keyboard"
import { track } from "@/lib/analytics"
import { AnswerBreakdown } from "./AnswerBreakdown"
import { AnswerForm } from "./AnswerForm"
import { AnswerVerdict, TimeUpVerdict } from "./AnswerVerdict"
import { CardPrompt, type CardPhase } from "./CardPrompt"
import { ChoiceOptions } from "./ChoiceOptions"
import { LimitReached } from "./LimitReached"
import { FlipButton } from "./FlipButton"
import { MeetDock } from "./MeetDock"
import { MnemonicFrame } from "./MnemonicFrame"
import { OutcomeDock } from "./OutcomeDock"
import { canPronounce } from "@/lib/pronunciation"
import { PausedPanel } from "./PausedPanel"
import { RevealButton } from "./RevealButton"
import { SessionHeader, type SessionPause } from "./SessionHeader"
import {
  loadedInputs,
  visitorInputs,
  type LoadedSession,
  type SessionGrading,
  type SessionInputs,
} from "./session-inputs"
import { FirstWordsSummary, SessionSummary } from "./SessionSummary"
import { SpeedCountdown } from "./SpeedCountdown"
import { useFocusMode, type FocusMode } from "./use-focus-mode"
import type { SessionStudyCard } from "./study-cards"
import {
  PREVIEW_LIMIT_OPENS_AT,
  previewInputs,
  type StudyPreviewName,
} from "./study-previews"
import { StudyPreviewSwitcher } from "./StudyPreviewSwitcher"
import { useActiveTime } from "./use-active-time"
import { usePauseWhenAway, type PauseWhenAway } from "./use-pause-when-away"
import { useKeepFirstAnswers } from "./use-keep-first-answers"
import { useSaveReviews } from "./use-save-reviews"
import { useSlideOnReveal } from "./use-slide-on-reveal"
import { useSpeedCountdown } from "./use-speed-countdown"
import { useThinkTime } from "./use-think-time"

const messages = {
  empty: {
    heading: "Nothing to study here right now",
    body: "This course has no words waiting for this kind of session. Pick another from your dashboard.",
  },
  notFound: {
    heading: "We couldn't find that course",
    body: "It may have been removed, or the link is out of date.",
  },
  back: "Back to dashboard",
  loadError: {
    heading: "We couldn't load this session",
    body: "Check your connection, then try again.",
  },
  saveFailed: "Some answers didn't save yet.",
  retry: "Try again",
} as const

type SessionWorkspaceProps = LoadedSession & {
  preview: StudyPreviewName | undefined
  /** The learner's auto-play setting (#249): where this session's sound starts. */
  autoPlay: boolean
  /** The learner's Classroom mode (#134): leaving the window pauses the session. */
  classroomMode: boolean
  /** The learner's grading settings (#133), fixed for the session. */
  grading: SessionGrading
  /**
   * A visitor's first words (#386): no answer is sent, and what needs an account steps aside. The header and
   * the summary ask for the account instead.
   */
  visitor?: boolean
}

/** Where a session's inputs come from: the loader's data, a visitor's first words, or a dev preview's. Past it, the session reads them alike. */
function sessionInputs(
  loaded: LoadedSession,
  preview: StudyPreviewName | undefined,
  grading: SessionGrading,
  visitor: boolean
): SessionInputs {
  if (visitor) return visitorInputs(loaded, grading)
  return import.meta.env.PREVIEWS && preview !== undefined
    ? previewInputs(preview, loaded, grading)
    : loadedInputs(loaded, grading)
}

type Shown = {
  session: SessionState<SessionStudyCard>
  /** Counts each time a card comes up. Meeting and practicing a word are two showings, as is a missed word coming back. */
  showing: number
}

function shownReducer(state: Shown, event: SessionEvent): Shown {
  const session = sessionReducer(state.session, event)
  if (session === state.session) return state
  // "answered" is the card on screen turned over, and a pause or resume hides or brings back the same card (#134).
  // Every other move brings one up, a restart included.
  const sameCard =
    session.status === "answered" ||
    session.status === "paused" ||
    state.session.status === "paused"
  return { session, showing: state.showing + (sameCard ? 0 : 1) }
}

/** What the session shows: while paused, the card it paused on, hidden (#134). */
type ShownState = Exclude<SessionState<SessionStudyCard>, { status: "paused" }>

function shownState(session: SessionState<SessionStudyCard>): ShownState {
  return session.status === "paused" ? session.resume : session
}

/** `CardPrompt`'s phase: the session's status and, for a word being met, its place in the batch ("New word 2 of 5"). */
function phaseOf(session: PausableState<SessionStudyCard>): CardPhase {
  return session.status === "meet"
    ? {
        status: "meet",
        current: session.batchSize - session.queue.length + 1,
        total: session.batchSize,
      }
    : { status: session.status }
}

/** What a session that sends no reviews has to save. */
const NO_REVIEWS: readonly SessionReview[] = []

/** One study session, from its first card to its summary. A learner's (`/study/$courseId`) and a visitor's first words (#386) are this one. */
export function SessionWorkspace({
  preview,
  autoPlay,
  classroomMode,
  grading,
  visitor = false,
  ...loaded
}: SessionWorkspaceProps): JSX.Element {
  const { course, mode } = loaded
  const inputs = sessionInputs(loaded, preview, grading, visitor)
  // What the reducer schedules and checks with. The names are only the dock's.
  const scheduling: Grading = {
    mode: inputs.grading.mode,
    desiredRetention: inputs.grading.desiredRetention,
  }
  const { learningLanguage, answerLanguage, speed } = inputs
  const [{ session: state, showing }, dispatch] = useReducer(
    shownReducer,
    inputs.start,
    (start): Shown => ({ session: start(), showing: 0 })
  )
  const paused = state.status === "paused"
  // Below, the session is what shows: while paused, the card it paused on, kept as it was under the pause (#134).
  const session = shownState(state)
  // Muting here lasts this session only and never saves (#269). The next one starts from the setting.
  const [soundOn, setSoundOn] = useState(autoPlay)
  // A visitor's answers are "kept": none is sent. They wait in this browser for the account (#387).
  const sent = useSaveReviews(
    inputs.reviews === "sent" ? session.reviews : NO_REVIEWS
  )
  useKeepFirstAnswers(visitor ? course.courseId : null, session.reviews)
  // The notice for answers that didn't save, or the daily limit, on demand.
  // Their retry and resume do nothing.
  const saving =
    inputs.reviews === "failed"
      ? { ...sent, failed: true, saved: false, retry: () => {} }
      : import.meta.env.PREVIEWS && inputs.reviews === "limit-reached"
        ? {
            ...sent,
            saved: false,
            limitReached: { opensAt: PREVIEW_LIMIT_OPENS_AT, open: false },
            unsaved: Math.min(1, session.reviews.length),
          }
        : import.meta.env.PREVIEWS && inputs.reviews === "limit-open"
          ? {
              ...sent,
              limitReached: { opensAt: PREVIEW_LIMIT_OPENS_AT, open: true },
            }
          : sent
  // The day's reviews are used up (#231): the session ends here, whatever was left.
  const { limitReached } = saving
  // A learn session that leaves words out has used up today's: the summary offers a few more (#258).
  const learnMore =
    mode === "learn" && inputs.newLeft > 0 && !saving.failed
      ? {
          courseId: course.courseId,
          count: extraNewCards(inputs.newLeft),
          ready: saving.saved,
        }
      : null

  const activeMs = useActiveTime(paused)
  const think = useThinkTime(activeMs, showing)
  // Active time when this round began, like a stopwatch lap, so a summary
  // after "Study these words again" counts that round only.
  const roundStartMs = useRef(0)
  const roundMs = useCallback((): number | null => {
    const now = activeMs()
    return now === null ? null : now - roundStartMs.current
  }, [activeMs])

  // The prompt card on screen, so focus can move to the next word.
  const promptRef = useRef<HTMLElement>(null)
  // On a wide screen the revealed card moves from one centered column to the start of two (#291).
  const beforeReveal = useSlideOnReveal(
    promptRef,
    session.status === "answered"
  )
  const moveOn = (event: SessionEvent): void => {
    // flushSync renders the next card now so focus can move to it. Otherwise focus
    // is lost with the pressed button and keyboard users restart from the page top.
    flushSync(() => {
      dispatch(event)
    })
    focusPrompt(promptRef.current)
  }
  const onRestart = (): void => {
    roundStartMs.current = activeMs() ?? 0
    moveOn({ type: "RESTART" })
  }

  // Derive, don't store (docs/state-management.md).
  const counts = sessionCounts(session)
  const { title, total, completed } = inputs.view({
    title: course.title,
    total: counts.total,
    completed: counts.settled,
  })
  const sound = {
    available: canPronounce && total > 0,
    on: soundOn,
    toggle: (): void => {
      setSoundOn((on) => !on)
    },
  }
  const browserFocus = useFocusMode()
  // A preview shows focus mode's header; its button does nothing, like a preview's retry.
  const focus: FocusMode =
    import.meta.env.PREVIEWS && inputs.focus === "shown"
      ? { available: true, on: true, toggle: () => {} }
      : {
          ...browserFocus,
          // Nothing to study, nothing to focus on. Once on, the way out stays.
          available: browserFocus.available && (total > 0 || browserFocus.on),
        }
  // Pausing (#134): only with a card on screen. Focus goes to Resume, then back to the card where the learner was.
  const canPause =
    total > 0 && limitReached === null && session.status !== "complete"
  const resumeRef = useRef<HTMLButtonElement>(null)
  // The last thing focused on the card, such as the answer field. Pressing Pause in the header doesn't change it.
  const lastCardFocus = useRef<EventTarget | null>(null)
  const pauseSession = (): void => {
    if (!canPause || paused) return
    flushSync(() => {
      dispatch({ type: "PAUSE" })
    })
    resumeRef.current?.focus({ preventScroll: true })
  }
  const resumeSession = (): void => {
    if (!paused) return
    flushSync(() => {
      dispatch({ type: "RESUME" })
    })
    const last = lastCardFocus.current
    if (
      last instanceof HTMLElement &&
      last.isConnected &&
      !opensPhoneKeyboard(last)
    ) {
      last.focus({ preventScroll: true })
    } else {
      focusPrompt(promptRef.current)
    }
  }
  const pause: SessionPause = {
    available: canPause,
    on: paused,
    toggle: paused ? resumeSession : pauseSession,
  }
  // Speed Review pauses when the tab is left, Classroom mode when the window is too.
  const pauseWhenAway: PauseWhenAway = classroomMode
    ? "window"
    : speed
      ? "tab"
      : "off"
  usePauseWhenAway(pauseWhenAway, pauseSession)

  // Speed Review (#134): the card on screen has its time, and running out turns it over as missed.
  const speedLimitMs =
    speed && session.status !== "complete"
      ? speedReviewMs(session.queue[0])
      : null
  const countdownRuns =
    speedLimitMs !== null &&
    session.status === "prompt" &&
    !paused &&
    limitReached === null
  useSpeedCountdown({
    running: countdownRuns,
    showing,
    limitMs: speedLimitMs ?? 0,
    sinceShownMs: think.sinceShownMs,
    onTimeUp: () => {
      beforeReveal()
      dispatch({ type: "TIME_UP", elapsedMs: speedLimitMs })
    },
  })

  // A card that asks for the word (#247) is answered in the learning language.
  const languages = { learning: learningLanguage, answer: answerLanguage }
  const typedLanguage =
    session.status === "complete"
      ? answerLanguage
      : exerciseLanguage(session.queue[0].exercise, languages)

  // Counted apart (#388): a visitor's first words, or a learner's session.
  const studiedAs = visitor ? "visitor" : "learner"
  const startedRef = useRef(false)
  const completedRef = useRef(false)
  useEffect(() => {
    if (startedRef.current || total === 0) return
    startedRef.current = true
    track({
      name: "session_started",
      properties: { course_id: course.courseId, studied_as: studiedAs },
    })
  }, [course.courseId, total, studiedAs])
  useEffect(() => {
    if (session.status !== "complete") {
      completedRef.current = false
      return
    }
    if (completedRef.current) return
    completedRef.current = true
    track({
      name: "session_completed",
      properties: {
        course_id: course.courseId,
        cards_reviewed: session.reviews.length,
        studied_as: studiedAs,
      },
    })
  }, [course.courseId, session, studiedAs])

  // A word being met, or a card turned over, shows its mnemonic beside it on a wide screen. A prompt never does: it would give the answer away.
  const sideBySide =
    total > 0 &&
    limitReached === null &&
    (session.status === "meet" || session.status === "answered")

  return (
    <>
      <SessionHeader
        title={title}
        total={total}
        completed={completed}
        account={
          visitor
            ? { visitor: true, courseId: course.courseId }
            : {
                visitor: false,
                feedbackAbout: {
                  courseId: course.courseId,
                  cardId:
                    session.status === "complete"
                      ? null
                      : session.queue[0].cardId,
                },
              }
        }
        sound={sound}
        focus={focus}
        pause={pause}
      />
      {/* A container, so the session widens with the room it has, focus mode's full screen included (#290). */}
      <main className="@container flex flex-1 justify-center px-4 py-10 sm:px-6 sm:py-16 lg:py-8">
        <div
          className={cn(
            "flex w-full max-w-xl flex-col gap-6 @5xl:my-auto",
            sideBySide && "@5xl:max-w-6xl"
          )}
        >
          {import.meta.env.PREVIEWS && preview !== undefined ? (
            <StudyPreviewSwitcher
              courseId={course.courseId}
              current={preview}
            />
          ) : null}
          {saving.failed ? <SaveFailedNotice onRetry={saving.retry} /> : null}
          {total === 0 ? (
            <EmptyState
              heading={messages.empty.heading}
              body={messages.empty.body}
            />
          ) : limitReached !== null ? (
            <LimitReached
              limit={limitReached}
              answered={session.reviews.length}
              unsaved={saving.unsaved}
              finished={session.status === "complete"}
              onResume={saving.resume}
            />
          ) : session.status === "complete" && visitor ? (
            <FirstWordsSummary
              finished={session.finished}
              reviews={session.reviews}
              activeMs={roundMs}
              learningLanguage={learningLanguage}
              courseId={course.courseId}
            />
          ) : session.status === "complete" ? (
            <SessionSummary
              finished={session.finished}
              reviews={session.reviews}
              activeMs={roundMs}
              learningLanguage={learningLanguage}
              onRestart={onRestart}
              learnMore={learnMore}
              courseId={course.courseId}
            />
          ) : (
            // While paused the card stays mounted, so a half-typed answer and the mnemonic picked survive, but it is
            // blurred and inert: unseen, unread, unfocusable (#134). The panel sits over its top.
            <div
              className="relative"
              onFocus={(event) => {
                if (!paused) lastCardFocus.current = event.target
              }}
            >
              {paused ? (
                <div className="absolute inset-x-0 top-0 z-10 flex justify-center pt-4 sm:pt-8">
                  <PausedPanel
                    away={pauseWhenAway}
                    onResume={resumeSession}
                    resumeRef={resumeRef}
                  />
                </div>
              ) : null}
              {/* Two columns from 64rem: the word, its meaning and example, then the mnemonic. DOM order is reading order. */}
              <div
                inert={paused}
                className={cn(
                  "flex flex-col gap-4",
                  sideBySide &&
                    "@5xl:grid @5xl:grid-cols-2 @5xl:items-stretch @5xl:gap-6",
                  paused &&
                    "min-h-80 blur-xl select-none motion-safe:transition-[filter]"
                )}
              >
                <div className="flex min-w-0 flex-col gap-6 @5xl:gap-4">
                  {speedLimitMs !== null && session.status === "prompt" ? (
                    <SpeedCountdown
                      key={showing}
                      limitMs={speedLimitMs}
                      sinceShownMs={think.sinceShownMs}
                      running={countdownRuns}
                    />
                  ) : null}
                  <CardPrompt
                    ref={promptRef}
                    // Beside its answer the card fills what its column has to spare, and no more: a verdict still fits at 1280 x 800.
                    className={cn(sideBySide && "@5xl:min-h-0 @5xl:flex-1")}
                    card={session.queue[0]}
                    mode={mode}
                    learningLanguage={learningLanguage}
                    answerLanguage={answerLanguage}
                    phase={phaseOf(session)}
                    showing={showing}
                    soundOn={soundOn}
                    onPlay={think.onPlay}
                  />
                  {session.status !== "prompt" ? (
                    <AnswerBreakdown
                      card={session.queue[0]}
                      learningLanguage={learningLanguage}
                      answerLanguage={answerLanguage}
                      meeting={session.status === "meet"}
                      verdict={
                        session.status === "answered" && session.timeUp ? (
                          <TimeUpVerdict />
                        ) : session.status === "answered" &&
                          session.evaluation !== null &&
                          session.answer !== null ? (
                          <AnswerVerdict
                            evaluation={session.evaluation}
                            answer={session.answer}
                            picked={
                              exerciseKind(session.queue[0].exercise) ===
                              "choice"
                            }
                            answerLanguage={typedLanguage}
                          />
                        ) : null
                      }
                    />
                  ) : exerciseKind(session.queue[0].exercise) === "flip" ? (
                    <FlipButton
                      onFlip={() => {
                        beforeReveal()
                        dispatch({ type: "FLIP", elapsedMs: think.elapsedMs() })
                      }}
                    />
                  ) : exerciseKind(session.queue[0].exercise) === "choice" ? (
                    <>
                      <ChoiceOptions
                        options={session.queue[0].options ?? []}
                        language={typedLanguage}
                        onChoose={(option) => {
                          beforeReveal()
                          dispatch({
                            type: "CHOOSE",
                            option,
                            elapsedMs: think.elapsedMs(),
                            languages,
                          })
                        }}
                      />
                      <RevealButton
                        onReveal={() => {
                          beforeReveal()
                          dispatch({
                            type: "REVEAL",
                            elapsedMs: think.elapsedMs(),
                          })
                        }}
                      />
                    </>
                  ) : (
                    <>
                      <AnswerForm
                        answerLanguage={typedLanguage}
                        onSubmit={(answer) => {
                          beforeReveal()
                          dispatch({
                            type: "SUBMIT",
                            answer,
                            elapsedMs: think.elapsedMs(),
                            strictness: inputs.grading.strictness,
                            languages,
                          })
                        }}
                      />
                      <RevealButton
                        onReveal={() => {
                          beforeReveal()
                          dispatch({
                            type: "REVEAL",
                            elapsedMs: think.elapsedMs(),
                          })
                        }}
                      />
                    </>
                  )}
                </div>
                {sideBySide ? (
                  <MnemonicFrame
                    // Keyed so each word opens on its own first mnemonic.
                    key={showing}
                    card={session.queue[0]}
                    learningLanguage={learningLanguage}
                    answerLanguage={answerLanguage}
                    remembersChoice={session.status === "meet"}
                    votes={!visitor}
                    className={
                      session.status === "meet"
                        ? undefined
                        : "animate-in duration-300 fade-in slide-in-from-bottom-2 motion-reduce:animate-none"
                    }
                  />
                ) : null}
              </div>
            </div>
          )}
        </div>
      </main>
      {/* Outside <main> so it can span the bottom of the screen, as the header spans the top. */}
      {/* No dock while paused: nothing can be answered until the card is back. */}
      {limitReached === null && !paused && session.status === "meet" ? (
        <MeetDock
          // Meeting a word saves nothing (#241): the next word, or the practice, comes up.
          onNext={() => {
            moveOn({ type: "NEXT" })
          }}
          onKnow={
            canMarkKnown(session.queue[0].progress)
              ? () => {
                  moveOn({
                    type: "KNOW",
                    elapsedMs: think.elapsedMs(),
                    now: new Date(),
                    grading: scheduling,
                  })
                }
              : undefined
          }
        />
      ) : null}
      {limitReached === null && !paused && session.status === "answered" ? (
        <OutcomeDock
          attempt={sessionAttempt(session)}
          elapsedMs={session.elapsedMs}
          progress={session.queue[0].progress}
          grading={inputs.grading}
          onResolve={(outcome) => {
            moveOn({
              type: "RESOLVE",
              outcome,
              now: new Date(),
              grading: scheduling,
            })
          }}
        />
      ) : null}
    </>
  )
}

/**
 * Brings the next card's term into view and focuses its prompt, unless a typing
 * card's answer field took focus as it mounted: it does, except on a phone.
 */
function focusPrompt(prompt: HTMLElement | null): void {
  if (prompt === null) return
  if (!(document.activeElement instanceof HTMLInputElement)) {
    prompt.focus({ preventScroll: true })
  }
  prompt.scrollIntoView({ block: "start" })
}

function EmptyState({
  heading,
  body,
}: {
  heading: string
  body: string
}): JSX.Element {
  return (
    <div className="flex flex-col items-center gap-4 rounded-xl border border-border bg-card p-8 text-center">
      <Heading level={2} size="3">
        {heading}
      </Heading>
      <Text variant="muted">{body}</Text>
      <Link to="/dashboard" className={cn(buttonVariants({ size: "touch" }))}>
        {messages.back}
      </Link>
    </div>
  )
}

/** Reviews that could not be saved after retrying. They are kept and sent again. */
function SaveFailedNotice({ onRetry }: { onRetry: () => void }): JSX.Element {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4"
    >
      <Text>{messages.saveFailed}</Text>
      <Button size="touch" variant="outline" onClick={onRetry}>
        {messages.retry}
      </Button>
    </div>
  )
}

export function SessionLoadError({ reset }: ErrorComponentProps): JSX.Element {
  const router = useRouter()
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16 sm:px-6">
      <div
        role="alert"
        className="flex w-full max-w-xl flex-col items-center gap-4 rounded-xl border border-border bg-card p-8 text-center"
      >
        <Heading level={1} size="3">
          {messages.loadError.heading}
        </Heading>
        <Text variant="muted">{messages.loadError.body}</Text>
        <div className="flex flex-wrap justify-center gap-3">
          <Button
            size="touch"
            onClick={() => {
              reset()
              void router.invalidate()
            }}
          >
            {messages.retry}
          </Button>
          <Link
            to="/dashboard"
            className={cn(
              buttonVariants({ size: "touch", variant: "outline" })
            )}
          >
            {messages.back}
          </Link>
        </div>
      </div>
    </main>
  )
}

export function CourseNotFound(): JSX.Element {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16 sm:px-6">
      <div className="w-full max-w-xl">
        <EmptyState
          heading={messages.notFound.heading}
          body={messages.notFound.body}
        />
      </div>
    </main>
  )
}
