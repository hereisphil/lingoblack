import type { JSX, ReactNode } from "react"
import { cn } from "@workspace/ui/lib/utils"
import type { StudyCard } from "./study-cards"

const messages = {
  region: "Answer",
  meetRegion: "About this word",
  meaning: "Meaning",
  // Read before the phonetic guide by screen readers only.
  pronunciation: "Pronunciation: ",
  example: "Example",
} as const

type AnswerBreakdownProps = {
  card: StudyCard
  /** BCP 47 tag of the term and example sentence. */
  learningLanguage: string
  /** BCP 47 tag of the meaning and example translation. */
  answerLanguage: string
  /** How a typed answer compared, shown first. Absent when revealed without typing. */
  verdict?: ReactNode
  /**
   * A word being met (#241) shows all of this at once, with no reveal, so
   * nothing takes focus: the prompt keeps it, as on any new card.
   */
  meeting?: boolean
}

/** Past this many characters, the meaning steps down a size on a wide screen, where it shares a row with the example (#291). */
const LONG_MEANING_CHARS = 20

/** Room below the answer's top edge that must be on screen, so the meaning shows. */
const MEANING_ROOM_PX = 160

/**
 * Focuses the answer, since the reveal button is gone. A plain `focus()` would scroll past the meaning, so the page
 * only scrolls when the prompt or meaning is hidden by the header or dock (root scroll padding, set by each).
 */
function focusOnMount(element: HTMLElement | null): void {
  if (element === null) {
    return
  }
  element.focus({ preventScroll: true })
  const prompt = element.previousElementSibling ?? element
  const root = getComputedStyle(document.documentElement)
  const headerRoom = Number.parseFloat(root.scrollPaddingTop) || 0
  const dockRoom = Number.parseFloat(root.scrollPaddingBottom) || 0
  const promptTop = prompt.getBoundingClientRect().top
  const answerTop = element.getBoundingClientRect().top
  if (
    promptTop < headerRoom ||
    answerTop + MEANING_ROOM_PX > window.innerHeight - dockRoom
  ) {
    prompt.scrollIntoView({ block: "start" })
  }
}

/** The revealed side of a study card: what it means, how it sounds, and an example. */
export function AnswerBreakdown({
  card,
  learningLanguage,
  answerLanguage,
  verdict,
  meeting = false,
}: AnswerBreakdownProps): JSX.Element {
  return (
    <section
      ref={meeting ? undefined : focusOnMount}
      tabIndex={meeting ? undefined : -1}
      aria-label={meeting ? messages.meetRegion : messages.region}
      className={cn(
        "flex flex-col gap-4 outline-none",
        !meeting &&
          "animate-in duration-300 fade-in slide-in-from-bottom-2 motion-reduce:animate-none"
      )}
    >
      {verdict}
      {/* One card with two parts on phones; two cards side by side from sm up. */}
      <div className="grid overflow-hidden rounded-xl border border-border bg-card sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:rounded-none sm:border-0 sm:bg-transparent">
        <div className="flex flex-col gap-2 p-6 sm:rounded-xl sm:border sm:border-border sm:bg-card">
          <h2 className="text-sm font-semibold text-foreground">
            {messages.meaning}
          </h2>
          <p
            lang={answerLanguage}
            className={cn(
              "font-heading text-3xl font-bold tracking-tight wrap-break-word text-answer",
              (card.answers[0]?.length ?? 0) > LONG_MEANING_CHARS &&
                "@5xl:text-2xl"
            )}
          >
            {card.answers[0]}
          </p>
          <p className="text-sm text-muted-foreground">
            <span className="sr-only">{messages.pronunciation}</span>
            {card.phonetic}
          </p>
        </div>
        <div className="flex flex-col gap-2 border-t border-border bg-muted/40 p-6 sm:rounded-xl sm:border">
          <h2 className="text-sm font-semibold text-foreground">
            {messages.example}
          </h2>
          <p lang={learningLanguage} className="text-lg italic">
            {card.example.text}
          </p>
          <p lang={answerLanguage} className="text-sm text-muted-foreground">
            {card.example.translation}
          </p>
        </div>
      </div>
    </section>
  )
}
