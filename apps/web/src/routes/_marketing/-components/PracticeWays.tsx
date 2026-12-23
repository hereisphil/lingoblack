import type { JSX, ReactNode } from "react"
import {
  CircleCheck,
  Ear,
  Image as ImageIcon,
  Keyboard,
  PenLine,
  type LucideIcon,
} from "lucide-react"
import type { Exercise } from "@workspace/core/study/exercise"
import { marketingSections } from "@/components/marketing-sections"
import { HomeSection, SectionHeading } from "./HomeSection"
import { demoWord } from "./word-demo-data"

const messages = {
  eyebrow: "Four ways to practice",
  title: "One word, tested four ways",
  lede: "Knowing a word means more than spotting it. Each review picks a different way in.",
  close: "A typo or a missing accent counts as close, not wrong.",
  whatMeans: "What does it mean?",
  whichWord: "Which word is this?",
  catPicture: "A cat",
} as const

type Way = {
  exercise: Exercise
  icon: LucideIcon
  title: string
  body: string
  preview: ReactNode
}

/** A field with a half-typed answer and a caret, drawn as a picture. */
function TypedField({
  text,
  lang,
}: {
  text: string
  lang: string
}): JSX.Element {
  return (
    <span className="flex h-11 w-full max-w-44 items-center rounded-lg border border-border-strong bg-background px-3 text-base">
      <span lang={lang}>{text}</span>
      <span className="ms-px h-5 w-0.5 bg-primary" />
    </span>
  )
}

const ways: readonly Way[] = [
  {
    exercise: "meaning-typed",
    icon: PenLine,
    title: "Type the meaning",
    body: "See the Spanish word. Type it in English.",
    preview: (
      <>
        <span
          lang={demoWord.learningLanguage}
          className="font-heading text-2xl font-bold"
        >
          {demoWord.term}
        </span>
        <TypedField text="ca" lang={demoWord.answerLanguage} />
      </>
    ),
  },
  {
    exercise: "listening-flip",
    icon: Ear,
    title: "Listen, then recall",
    body: "Hear the word, think of its meaning, then flip.",
    preview: (
      <>
        <span className="flex size-14 items-center justify-center rounded-full bg-secondary text-primary">
          <Ear className="size-6" />
        </span>
        <span className="text-base font-semibold">{messages.whatMeans}</span>
      </>
    ),
  },
  {
    exercise: "picture-flip",
    icon: ImageIcon,
    title: "Name the picture",
    body: "See what the word means. Recall the word itself.",
    preview: (
      <>
        <img
          src="/meaning-pictures/cat.svg"
          alt=""
          width={64}
          height={64}
          className="size-16"
        />
        <span className="text-base font-semibold">{messages.whichWord}</span>
      </>
    ),
  },
  {
    exercise: "term-typed",
    icon: Keyboard,
    title: "Type the word",
    body: "See the English meaning. Type the Spanish word.",
    preview: (
      <>
        <span
          lang={demoWord.answerLanguage}
          className="font-heading text-2xl font-bold"
        >
          {demoWord.meaning}
        </span>
        <TypedField text="el gat" lang={demoWord.learningLanguage} />
      </>
    ),
  },
]

/** The four exercises (#245), each with a small drawing of its card (#292). The header's Features link lands here. */
export function PracticeWays(): JSX.Element {
  return (
    <HomeSection
      id={marketingSections.features}
      labelledBy="practice-ways-title"
      className="bg-muted/60"
    >
      <SectionHeading
        id="practice-ways-title"
        eyebrow={messages.eyebrow}
        title={messages.title}
        lede={messages.lede}
      />
      <ul className="mt-12 grid gap-4 md:grid-cols-2">
        {ways.map(({ exercise, icon: Icon, title, body, preview }) => (
          <li
            key={exercise}
            className="@container rounded-2xl border bg-card p-6"
          >
            {/* A query reads its container, never itself, so the layout sits one level in. */}
            <div className="flex flex-col gap-5 @[28rem]:flex-row @[28rem]:items-center">
              <div className="grow">
                <span className="flex size-11 items-center justify-center rounded-xl bg-secondary text-primary">
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <h3 className="mt-4 text-xl font-semibold text-foreground-strong">
                  {title}
                </h3>
                <p className="mt-2 text-base leading-relaxed text-muted-foreground">
                  {body}
                </p>
              </div>
              {/* A picture of the card, not a control. */}
              <div
                aria-hidden="true"
                className="flex min-h-36 shrink-0 flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-background/60 p-4 @[28rem]:w-48"
              >
                {preview}
              </div>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-8 flex items-start gap-2 text-base font-medium text-foreground">
        <CircleCheck
          aria-hidden="true"
          className="mt-0.5 size-5 shrink-0 text-success"
        />
        {messages.close}
      </p>
    </HomeSection>
  )
}
