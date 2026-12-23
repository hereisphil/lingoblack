import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type JSX,
  type Ref,
} from "react"
import { Volume2, VolumeX } from "lucide-react"
import type { StudyMode } from "@workspace/core/study/course-progress"
import {
  exerciseAsks,
  exerciseKind,
  type Exercise,
} from "@workspace/core/study/exercise"
import { Button } from "@workspace/ui/components/button"
import { Spinner } from "@workspace/ui/components/spinner"
import { cn } from "@workspace/ui/lib/utils"
import { useFormatters } from "@/lib/formatters"
import { canPronounce, pronounce, pronounceUnasked } from "@/lib/pronunciation"
import { promptIds } from "./prompt-ids"
import { ShortcutHint } from "./ShortcutHint"
import type { MeaningImage, SessionStudyCard } from "./study-cards"
import { useShortcutKeys } from "./use-shortcut-keys"

const messages = {
  // A learn session's steps (#241): meet a few new words (`meet`), then practice them (`mode.learn`).
  mode: {
    review: "Review",
    learn: "Practice",
    practice: "Practice tricky words",
  },
  meet: "New word {current} of {total}",
  instruction: "What does this mean in {language}?",
  // One question per exercise (#245): what the learner recalls, and in which language.
  termInstruction: "How do you say this in {language}?",
  listeningInstruction: "Listen. What does it mean?",
  pictureInstruction: "What's this in {language}?",
  // Shown when another word has the same meaning, like ser and estar for "to be" (#247).
  hint: "<label>Hint:</label> <sentence>{sentence}</sentence>",
  listen: "Play the word",
  partOfSpeech: {
    noun: "Noun",
    verb: "Verb",
    adjective: "Adjective",
    adverb: "Adverb",
    phrase: "Phrase",
  },
  gender: {
    masculine: "Masculine",
    feminine: "Feminine",
    neuter: "Neuter",
  },
  grammarWithGender: "{partOfSpeech} · {gender}",
  pronounce: "Play pronunciation",
  playKey: "R",
  // Beside an answer field, where R is a letter.
  playKeyTyping: "Alt+R",
  // Shown when the key is pressed with Sound off (#313): the learner may have forgotten it.
  soundOff: "Sound is off. Turn on Sound to play words with {key}.",
} as const

/** Where the card on screen is: a new word being met (#241) and its place in the batch, asked, or answered. */
export type CardPhase =
  | { status: "meet"; current: number; total: number }
  | { status: "prompt" }
  | { status: "answered" }

type CardPromptProps = {
  /** Its `exercise` sets the front; once revealed every card shows the word. `sameMeaning` adds a hint to a production card (#247). */
  card: SessionStudyCard
  mode: StudyMode
  /** BCP 47 tag of `card.term`. */
  learningLanguage: string
  /** BCP 47 tag the learner answers in. */
  answerLanguage: string
  phase: CardPhase
  /** Changes each time a card comes up, even the same word coming straight back, so its term plays again. */
  showing: number
  /** Whether words play on their own this session (#269). Off, a word plays only on a press. */
  soundOn: boolean
  /** Called each time a listening front's word starts playing, on its own or by the button: think time starts at the first (#246). */
  onPlay: () => void
  /** The study session moves focus here when a new word comes up. */
  ref?: Ref<HTMLElement>
  /** Placement in the session's layout, such as filling its column on a wide screen (#291). */
  className?: string
}

/** Past this many characters, a revealed term steps down a size on a wide screen, so a phrase leaves room for its answer (#291). */
const LONG_TERM_CHARS = 24

/** What the top of the card shows: the word, or one exercise's front. */
type Face = "term" | "meaning" | "listening" | "picture"

/** What a card shows while it asks. */
function frontOf(exercise: Exercise): Face {
  switch (exercise) {
    case "meaning-typed":
    case "meaning-choice":
      return "term"
    case "term-typed":
    case "term-choice":
      return "meaning"
    case "listening-flip":
      return "listening"
    case "picture-flip":
      return "picture"
  }
}

/**
 * The top of a study card: what to recall from, by exercise (#245). Once
 * revealed it shows the word, its part of speech and a button to hear it.
 */
export function CardPrompt({
  card,
  mode,
  learningLanguage,
  answerLanguage,
  phase,
  showing,
  soundOn,
  onPlay,
  ref,
  className,
}: CardPromptProps): JSX.Element {
  const { format, languageName, rich } = useFormatters()
  // Once the answer shows, or while a word is being met, the card shows the word and no instruction to recall it.
  const revealed = phase.status !== "prompt"
  const face = revealed ? "term" : frontOf(card.exercise)
  // Hearing the word each time it comes up is how the sound sticks. When the word is the
  // answer, the sound would give it away, so it waits for the reveal.
  const playable =
    soundOn && (revealed || exerciseAsks(card.exercise) === "meaning")
  // The showing whose key was pressed with Sound off (#313). The next card starts without the notice.
  const [mutedKeyAt, setMutedKeyAt] = useState<number | null>(null)
  // Only a typed card has an answer field under it: a choice card (#137) shows the word too, and R plays there.
  const typing = !revealed && exerciseKind(card.exercise) === "typed"
  const soundOffNotice =
    !soundOn && mutedKeyAt === showing
      ? format(messages.soundOff, {
          key: typing ? messages.playKeyTyping : messages.playKey,
        })
      : null
  const onMutedKey = (): void => {
    setMutedKeyAt(showing)
  }
  const onPlayUnasked = useEffectEvent(() => {
    if (face === "listening") onPlay()
  })
  useEffect(
    () =>
      playable
        ? pronounceUnasked(card.term, learningLanguage, onPlayUnasked)
        : undefined,
    [card.term, learningLanguage, showing, playable]
  )
  const partOfSpeech = messages.partOfSpeech[card.partOfSpeech]
  // The gender gives a noun's article away (#311), so a card asking for the word waits to show it, unless
  // another word shares the meaning: "friend" is l'ami or l'amie.
  const hidesGender =
    face === "meaning" && (card.sameMeaning?.length ?? 0) === 0
  const grammar =
    card.gender === undefined || hidesGender
      ? partOfSpeech
      : format(messages.grammarWithGender, {
          partOfSpeech,
          gender: messages.gender[card.gender],
        })

  return (
    <section
      ref={ref}
      // Focusable by script only, so the next word can take focus from the dock's button.
      tabIndex={-1}
      aria-labelledby="session-mode"
      className={cn(
        "flex flex-col rounded-xl border border-border bg-card p-6 outline-none sm:min-h-72 sm:gap-6 sm:p-8",
        // On phones the card tightens once revealed, so the answer sits right under the term.
        revealed ? "gap-2" : "min-h-72 gap-6",
        className
      )}
    >
      <p
        id="session-mode"
        className="self-end text-sm font-semibold text-foreground"
      >
        {phase.status === "meet"
          ? format(messages.meet, {
              current: phase.current,
              total: phase.total,
            })
          : messages.mode[mode]}
      </p>
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        {face === "term" ? (
          <>
            {revealed ? null : (
              <Instruction>
                {format(messages.instruction, {
                  language: languageName(answerLanguage),
                })}
              </Instruction>
            )}
            <Headline
              text={card.term}
              lang={learningLanguage}
              grammar={grammar}
              // A choice card's options need the room as much as an answer does (#137).
              compact={
                (revealed || exerciseKind(card.exercise) === "choice") &&
                card.term.length > LONG_TERM_CHARS
              }
            />
            {canPronounce ? (
              // Keyed so a new card starts with a fresh button, never a leftover spinner.
              <PronounceButton
                key={showing}
                text={card.term}
                lang={learningLanguage}
                soundOn={soundOn}
                typing={typing}
                onMutedKey={onMutedKey}
              />
            ) : null}
            <SoundOffNotice text={soundOffNotice} />
          </>
        ) : face === "meaning" ? (
          <>
            <Instruction>
              {format(messages.termInstruction, {
                language: languageName(learningLanguage),
              })}
            </Instruction>
            <Headline
              text={card.answers[0]}
              lang={answerLanguage}
              grammar={grammar}
            />
            {/* The example's translation tells ser from estar without giving the word away, which a
                blanked-out example can't: the verb is conjugated in it. */}
            {(card.sameMeaning?.length ?? 0) > 0 ? (
              <p className="max-w-prose text-base text-muted-foreground">
                {rich(
                  messages.hint,
                  {
                    label: (text) => (
                      <span className="font-semibold text-foreground">
                        {text}
                      </span>
                    ),
                    sentence: (text) => (
                      <span lang={answerLanguage}>{text}</span>
                    ),
                  },
                  { sentence: card.example.translation }
                )}
              </p>
            ) : null}
          </>
        ) : face === "listening" ? (
          <>
            <Instruction>{messages.listeningInstruction}</Instruction>
            <PronounceButton
              key={showing}
              text={card.term}
              lang={learningLanguage}
              label={messages.listen}
              large
              onPlay={onPlay}
              soundOn={soundOn}
              onMutedKey={onMutedKey}
            />
            <SoundOffNotice text={soundOffNotice} />
          </>
        ) : (
          <>
            {card.meaningImage === undefined ? null : (
              <Picture picture={card.meaningImage} />
            )}
            <Instruction>
              {format(messages.pictureInstruction, {
                language: languageName(learningLanguage),
              })}
            </Instruction>
          </>
        )}
      </div>
    </section>
  )
}

/** The question above the prompt. The answer field reads it as its description. */
function Instruction({ children }: { children: string }): JSX.Element {
  return (
    <p id={promptIds.instruction} className="text-base text-muted-foreground">
      {children}
    </p>
  )
}

/** What the card is about, large: the word, or its meaning on a production card (#247), with its grammar. */
function Headline({
  text,
  lang,
  grammar,
  compact = false,
}: {
  text: string
  /** BCP 47 tag of `text`, so screen readers and speech pick the right voice. */
  lang: string
  grammar: string
  /** A long term, a size down on a wide screen: beside its answer, or above choices (#137). */
  compact?: boolean
}): JSX.Element {
  return (
    <>
      <p
        id={promptIds.term}
        lang={lang}
        className={cn(
          "font-heading text-4xl font-bold tracking-tight text-balance break-words sm:text-6xl",
          compact && "@5xl:text-4xl"
        )}
      >
        {text}
      </p>
      <p className="text-sm text-muted-foreground">{grammar}</p>
    </>
  )
}

/** A picture of the meaning, alone: no caption, which would give the answer away. */
function Picture({ picture }: { picture: MeaningImage }): JSX.Element {
  return (
    <img
      src={picture.src}
      alt={picture.alt}
      className="size-40 object-contain sm:size-48"
    />
  )
}

/** The spinner stays at least this long so it reads as feedback, not a flicker. */
const MIN_LOADING_MS = 1000

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms)
  })
}

/** Why the key played nothing. Always on the card, so a screen reader announces it when it fills. */
function SoundOffNotice({ text }: { text: string | null }): JSX.Element {
  return (
    <div role="status" className="empty:hidden">
      {text === null ? null : (
        <p className="flex items-start gap-2 text-start text-sm text-muted-foreground">
          <VolumeX aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {text}
        </p>
      )}
    </div>
  )
}

function PronounceButton({
  text,
  lang,
  label = messages.pronounce,
  large = false,
  onPlay,
  soundOn,
  typing = false,
  onMutedKey,
}: {
  text: string
  /** BCP 47 tag of `text`. */
  lang: string
  label?: string
  /** The listening card's front, where the sound is the whole prompt. */
  large?: boolean
  onPlay?: (() => void) | undefined
  /** Whether words play on their own this session. Off, the key plays nothing; a press still plays (#269). */
  soundOn: boolean
  /** Beside an answer field, where R is a letter: the hint names Alt+R, the key that works there. */
  typing?: boolean
  /** Called when the key is pressed with Sound off. */
  onMutedKey: () => void
}): JSX.Element {
  const [isStarting, setIsStarting] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)

  async function play(): Promise<void> {
    onPlay?.()
    setIsStarting(true)
    await Promise.all([pronounce(text, lang), wait(MIN_LOADING_MS)])
    setIsStarting(false)
  }

  function press(): void {
    if (!isStarting) {
      void play()
    }
  }

  // The button's key (#313). A paused card is inert (#134): its button can't be pressed, and its key does nothing.
  function pressByKey(): void {
    const inert = buttonRef.current?.closest("[inert]") ?? null
    if (inert !== null) return
    // Sound off stays off: the key says why instead of playing.
    if (soundOn) press()
    else onMutedKey()
  }
  // R types in the answer field, so Alt+R plays from there.
  useShortcutKeys({ r: pressByKey, R: pressByKey, "Alt+KeyR": pressByKey })

  return (
    <div className="relative">
      <Button
        ref={buttonRef}
        variant="secondary"
        size="icon-touch"
        className={cn("rounded-full", large && "size-24")}
        aria-label={label}
        aria-keyshortcuts="R Alt+R"
        // Not `disabled`: that would drop keyboard focus mid-press. Repeat presses are ignored instead.
        aria-busy={isStarting}
        onClick={press}
      >
        {/* Keyed so each icon remounts and plays the quick fade-in when they swap. */}
        <span
          key={isStarting ? "loading" : "ready"}
          className="flex animate-in duration-200 zoom-in-75 fade-in motion-reduce:animate-none"
        >
          {isStarting ? (
            <Spinner className={large ? "size-10" : "size-5"} />
          ) : (
            <Volume2
              aria-hidden="true"
              className={large ? "size-10" : "size-5"}
            />
          )}
        </span>
      </Button>
      {/* Outside the button: "Alt+R" inside it would be visible text its name leaves out (WCAG 2.5.3). */}
      <ShortcutHint
        shortcut={typing ? messages.playKeyTyping : messages.playKey}
        placement="outside"
      />
    </div>
  )
}
