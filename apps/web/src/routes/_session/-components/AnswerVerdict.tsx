import type { JSX } from "react"
import { CircleAlert, CircleCheck, CircleX, TimerOff } from "lucide-react"
import type { Evaluation, NearReason } from "@workspace/core/answer/evaluate"
import {
  isAddition,
  markAdditions,
  markDifferences,
  type MarkedText,
  type SpellingDifference,
} from "@workspace/core/answer/spelling"
import { cn } from "@workspace/ui/lib/utils"
import { useFormatters } from "@/lib/formatters"

const messages = {
  exact: "Correct!",
  accent: "Almost! Check the accents.",
  typo: "So close! Just a typo.",
  // Strict spelling (#147): the word was right, but not written exactly.
  case: "Almost! Check the capitals.",
  punctuation: "Almost! Check the punctuation.",
  spacing: "Almost! Check the spaces.",
  // estar on ser's card (#247): right for the meaning, but not the word the card teaches.
  otherWord: "That works too! This card asks for another word.",
  // "eat" for manger (#312): the verb is right, but an infinitive is the whole of "to eat".
  infinitive: "Almost! Give the whole infinitive.",
  infinitiveIs: "Infinitive: <answer>{answer}</answer>",
  // "fromage" or "la fromage" for le fromage (#311): the noun is right, and its article shows its gender.
  article: "Almost! Check the article.",
  articleIs: "With its article: <answer>{answer}</answer>",
  wrong: "Not quite",
  // One template so translators can move the answer within the sentence.
  youAnswered: "You answered <answer>{answer}</answer>",
  // A choice card's pick (#137).
  youPicked: "You picked <answer>{answer}</answer>",
  // The accepted answer, with what differed highlighted (#147).
  spelled: "It's written <answer>{answer}</answer>",
  // Read after a highlighted stretch, since a highlight alone is only seen.
  slips: {
    letters: "check the letters",
    accent: "check the accent",
    case: "check the capitals",
    punctuation: "check the punctuation",
    spacing: "check the spaces",
  },
  // Read for something the learner added: nothing in the accepted answer to check, only what to take out.
  additions: {
    letters: "remove the extra letters: {text}",
    accent: "remove the extra accent",
    case: "check the capitals",
    punctuation: "remove the extra punctuation: {text}",
    spacing: "remove the extra space",
  },
  // Speed Review (#134): the card ran out of time, so its answer shows. The dock says it comes back.
  timeUp: "Time's up!",
  timeUpDetail: "Here's the answer.",
} as const

// Solid container tints, not alpha tints whose contrast shifts with what's behind them.
// Text is 9:1 or better in both themes; borders are 3:1 or better against tint and page.
const tones = {
  success: {
    box: "border-success bg-success-container",
    text: "text-success-container-foreground",
    Icon: CircleCheck,
  },
  warning: {
    box: "border-warning bg-warning-container",
    text: "text-warning-container-foreground",
    Icon: CircleAlert,
  },
  wrong: {
    box: "border-destructive bg-destructive-container",
    text: "text-destructive-container-foreground",
    Icon: CircleX,
  },
} as const

const nearTitles = {
  accent: messages.accent,
  typo: messages.typo,
  "other-word": messages.otherWord,
  infinitive: messages.infinitive,
  article: messages.article,
  case: messages.case,
  punctuation: messages.punctuation,
  spacing: messages.spacing,
} as const satisfies Record<NearReason, string>

function verdictOf(evaluation: Evaluation): {
  title: string
  tone: keyof typeof tones
} {
  switch (evaluation.verdict) {
    case "exact":
      return { title: messages.exact, tone: "success" }
    case "near":
      return { title: nearTitles[evaluation.reason], tone: "warning" }
    case "wrong":
      return { title: messages.wrong, tone: "wrong" }
  }
}

type AnswerVerdictProps = {
  evaluation: Evaluation
  /** What the learner typed, or picked. */
  answer: string
  /** The answer was picked from options, not typed (#137). */
  picked?: boolean
  /** BCP 47 tag of `answer`: the learning language on a production card (#247). */
  answerLanguage: string
}

/**
 * How a typed answer compared, from `@workspace/core`'s Evaluator. Color is
 * never the only signal: each verdict has its own icon and words.
 */
export function AnswerVerdict({
  evaluation,
  answer,
  picked = false,
  answerLanguage,
}: AnswerVerdictProps): JSX.Element {
  const { rich } = useFormatters()
  const { title, tone } = verdictOf(evaluation)
  const { box, text, Icon } = tones[tone]
  const differences =
    evaluation.verdict === "near" ? evaluation.differences : []
  const whole = evaluation.verdict === "near" ? wholeAnswer(evaluation) : null

  return (
    <div
      className={cn("flex items-start gap-3 rounded-xl border px-5 py-4", box)}
    >
      <Icon aria-hidden="true" className={cn("mt-0.5 size-5 shrink-0", text)} />
      <div className="flex min-w-0 flex-col gap-1">
        <p className={cn("font-semibold", text)}>{title}</p>
        <p className={cn("text-sm", text)}>
          {rich(
            picked ? messages.youPicked : messages.youAnswered,
            {
              // Tags are matched in the template before `answer` is filled in, so typed "<…>" stays plain text.
              answer: (text) => (
                <span
                  lang={answerLanguage}
                  className="font-medium wrap-break-word text-foreground"
                >
                  {differences.some(isAddition) ? (
                    <>
                      <Marked parts={markAdditions(answer, differences)} />
                      <span className="sr-only">{text}</span>
                    </>
                  ) : (
                    text
                  )}
                </span>
              ),
            },
            { answer }
          )}
        </p>
        {evaluation.verdict === "near" && differences.length > 0 ? (
          <p className={cn("mt-1 text-base", text)}>
            {rich(
              messages.spelled,
              {
                // The template's plain text is replaced by the highlighted answer.
                answer: () => (
                  <Written
                    answer={evaluation.matched}
                    differences={differences}
                    language={answerLanguage}
                  />
                ),
              },
              { answer: evaluation.matched }
            )}
          </p>
        ) : null}
        {whole === null ? null : (
          <p className={cn("mt-1 text-base", text)}>
            {rich(
              whole.template,
              {
                answer: (matched) => (
                  <span
                    lang={answerLanguage}
                    className="text-lg font-semibold wrap-break-word text-foreground"
                  >
                    {matched}
                  </span>
                ),
              },
              { answer: whole.answer }
            )}
          </p>
        )}
      </div>
    </div>
  )
}

/** For an answer right but for the word that opens it: the whole of it, and what to call it. */
function wholeAnswer(
  evaluation: Extract<Evaluation, { verdict: "near" }>
): { template: string; answer: string } | null {
  switch (evaluation.reason) {
    case "infinitive":
      return { template: messages.infinitiveIs, answer: evaluation.matched }
    case "article":
      return { template: messages.articleIs, answer: evaluation.matched }
    default:
      return null
  }
}

/**
 * The accepted answer with what the learner missed highlighted. A screen reader hears the
 * whole word, then what to check or take out, never a word broken at each highlight.
 */
function Written({
  answer,
  differences,
  language,
}: {
  answer: string
  differences: readonly SpellingDifference[]
  language: string
}): JSX.Element {
  const { format } = useFormatters()
  const parts = markDifferences(answer, differences)
  const slips = [
    ...parts.flatMap((part) =>
      part.kinds.map((kind) => `${messages.slips[kind]}: ${part.text}`)
    ),
    ...differences
      .filter(isAddition)
      .map(({ kind, typed }) =>
        format(messages.additions[kind], { text: typed })
      ),
  ]
  return (
    <span className="text-lg font-semibold wrap-break-word text-foreground">
      <span lang={language}>
        <Marked parts={parts} />
      </span>
      <span className="sr-only">
        <span lang={language}>{parts.map((part) => part.text).join("")}</span>
        {` (${slips.join(", ")})`}
      </span>
    </span>
  )
}

/** An answer with its slips highlighted, for the eye only: say it whole beside this. */
function Marked({ parts }: { parts: readonly MarkedText[] }): JSX.Element {
  return (
    <span aria-hidden="true">
      {parts.map((part, index) =>
        part.kinds.length === 0 ? (
          part.text
        ) : (
          <mark
            key={index}
            className="mx-px rounded-sm bg-warning box-decoration-clone px-0.5 text-background underline decoration-2 underline-offset-4"
          >
            {part.text}
          </mark>
        )
      )}
    </span>
  )
}

/** Speed Review's countdown ran out (#134): missed, with its own icon and words, so it never reads as a wrong answer. */
export function TimeUpVerdict(): JSX.Element {
  const { box, text } = tones.wrong
  return (
    <div
      className={cn("flex items-start gap-3 rounded-xl border px-5 py-4", box)}
    >
      <TimerOff
        aria-hidden="true"
        className={cn("mt-0.5 size-5 shrink-0", text)}
      />
      <div className="flex min-w-0 flex-col gap-1">
        <p className={cn("font-semibold", text)}>{messages.timeUp}</p>
        <p className={cn("text-sm", text)}>{messages.timeUpDetail}</p>
      </div>
    </div>
  )
}
