import type { JSX, ReactNode } from "react"
import { Link } from "@tanstack/react-router"
import type { MnemonicStoryPart } from "@workspace/schemas/content/mnemonic"
import { Heading } from "@workspace/ui/components/heading"
import { Section } from "@workspace/ui/components/section"
import { Text } from "@workspace/ui/components/text"
import { StoryPart } from "@/components/story-part"
import { useFormatters } from "@/lib/formatters"

/** A word from a course with its memory story, as the course file has it. */
export type ArticleExample = {
  cardId: string
  term: string
  phonetic: string
  meaning: string
  story: readonly MnemonicStoryPart[]
}

type ArticleTable = {
  /** Read by screen readers, and not shown: the heading above says it. */
  caption: string
  head: readonly string[]
  /** The first cell of a row is its heading. */
  rows: readonly (readonly string[])[]
}

/** A paragraph, a list, a table or a worked example. All text may use the tags below. */
type ArticleBlock =
  | string
  | { list: readonly string[] }
  | { table: ArticleTable }
  | { example: ArticleExample; note: string }

export type ArticleSection = {
  /** The heading's anchor, so a section can be linked: `/about#contact`. */
  id: string
  title: string
  body: readonly ArticleBlock[]
}

const messages = {
  updated: "Last updated {date}",
  onThisPage: "On this page",
} as const

const inlineLink =
  "font-semibold wrap-break-word text-link underline underline-offset-4"

type RichTags = Record<string, (chunk: string) => ReactNode>

const course = (courseId: string) =>
  function CourseLink(chunk: string): ReactNode {
    return (
      <Link
        to="/courses/$courseId"
        params={{ courseId }}
        className={inlineLink}
      >
        {chunk}
      </Link>
    )
  }

/**
 * Tags every article may use. `<strong>` leads a paragraph, `<es>` and `<fr>`
 * mark a word's language, and the rest link LingoBlack's own pages.
 */
const articleTags: RichTags = {
  strong: (chunk) => (
    <strong className="font-semibold text-foreground-strong">{chunk}</strong>
  ),
  es: (chunk) => <span lang="es">{chunk}</span>,
  fr: (chunk) => <span lang="fr">{chunk}</span>,
  courses: (chunk) => (
    <Link to="/courses" className={inlineLink}>
      {chunk}
    </Link>
  ),
  spanish: course("spanish-starter"),
  french: course("french-starter"),
  about: (chunk) => (
    <Link to="/about" className={inlineLink}>
      {chunk}
    </Link>
  ),
  privacy: (chunk) => (
    <Link to="/privacy" className={inlineLink}>
      {chunk}
    </Link>
  ),
  terms: (chunk) => (
    <Link to="/terms" className={inlineLink}>
      {chunk}
    </Link>
  ),
  conduct: (chunk) => (
    <Link to="/code-of-conduct" className={inlineLink}>
      {chunk}
    </Link>
  ),
  memrisePage: (chunk) => (
    <Link to="/alternatives/memrise" className={inlineLink}>
      {chunk}
    </Link>
  ),
  ankiPage: (chunk) => (
    <Link to="/alternatives/anki" className={inlineLink}>
      {chunk}
    </Link>
  ),
  fsrsPage: (chunk) => (
    <Link to="/blog/fsrs-explained" className={inlineLink}>
      {chunk}
    </Link>
  ),
  spanishGuide: (chunk) => (
    <Link to="/blog/how-to-remember-spanish-words" className={inlineLink}>
      {chunk}
    </Link>
  ),
  frenchGuide: (chunk) => (
    <Link to="/blog/how-to-remember-french-words" className={inlineLink}>
      {chunk}
    </Link>
  ),
}

/**
 * The frame of the written pages (#212): about, the comparisons and the guides.
 * Plain content with no app state, so it can move to static HTML (#178).
 */
export function ArticlePage({
  title,
  updated,
  intro,
  afterIntro,
  sections,
  links = {},
  values = {},
  learningLanguage = "en",
}: {
  title: string
  /** "YYYY-MM-DD" of the last change to what the page says. */
  updated: string
  /** The answer, before anything else (docs/aeo.md, "Pages that answer"). */
  intro: readonly string[]
  /** A part of the page that isn't prose, shown before the contents. */
  afterIntro?: ReactNode
  sections: readonly ArticleSection[]
  /** Other sites' pages, by tag: `<anki>Anki</anki>` links `links.anki`. */
  links?: Readonly<Record<string, string>>
  /** What `{name}` in the text stands for. A number is written in the reader's locale. */
  values?: Readonly<Record<string, string | number>>
  /** BCP 47 tag of the language the worked examples teach. */
  learningLanguage?: string
}): JSX.Element {
  const { calendarDate, format, rich } = useFormatters()
  const tags: RichTags = { ...articleTags }
  for (const [tag, href] of Object.entries(links)) {
    tags[tag] = (chunk) => (
      <a href={href} className={inlineLink}>
        {chunk}
      </a>
    )
  }

  const block = (item: ArticleBlock): JSX.Element => {
    if (typeof item === "string") {
      return <Text key={item}>{rich(item, tags, values)}</Text>
    }
    if ("list" in item) {
      return (
        <ul
          key={item.list.join()}
          className="list-disc space-y-2 ps-6 text-base leading-7 marker:text-muted-foreground"
        >
          {item.list.map((entry) => (
            <li key={entry}>{rich(entry, tags, values)}</li>
          ))}
        </ul>
      )
    }
    if ("table" in item) {
      const { caption, head, rows } = item.table
      const [topic = "", ...columns] = head
      // A grid with table roles, not a <table>: on a phone a row's topic sits above its two cells,
      // which table layout can't do. Every row has a topic and two cells.
      return (
        <div
          key={caption}
          role="table"
          aria-label={caption}
          className="@container overflow-hidden rounded-xl border bg-card text-base leading-6"
        >
          <div role="rowgroup">
            <div
              role="row"
              className="grid grid-cols-2 border-b @[34rem]:grid-cols-3"
            >
              <div
                role="columnheader"
                className="sr-only font-semibold wrap-break-word text-foreground-strong @[34rem]:not-sr-only @[34rem]:p-4"
              >
                {topic}
              </div>
              {columns.map((cell) => (
                <div
                  key={cell}
                  role="columnheader"
                  className="self-end p-3 font-semibold wrap-break-word text-foreground-strong @[34rem]:p-4"
                >
                  {cell}
                </div>
              ))}
            </div>
          </div>
          <div role="rowgroup" className="divide-y">
            {rows.map(([name = "", ...cells]) => (
              <div
                key={name}
                role="row"
                className="grid grid-cols-2 @[34rem]:grid-cols-3"
              >
                <div
                  role="rowheader"
                  className="col-span-2 px-3 pt-3 font-semibold wrap-break-word text-foreground-strong @[34rem]:col-span-1 @[34rem]:p-4"
                >
                  {name}
                </div>
                {cells.map((cell) => (
                  <div
                    key={cell}
                    role="cell"
                    className="p-3 wrap-break-word text-foreground @[34rem]:p-4"
                  >
                    {rich(cell, tags, values)}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      )
    }
    const { example, note } = item
    return (
      <figure
        key={example.cardId}
        className="rounded-xl border bg-card p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span
            lang={learningLanguage}
            className="text-xl font-semibold wrap-break-word text-foreground-strong"
          >
            {example.term}
          </span>
          <span
            translate="no"
            className="text-base wrap-break-word text-muted-foreground"
          >
            {example.phonetic}
          </span>
          <span className="text-base text-foreground">{example.meaning}</span>
        </div>
        <blockquote className="mt-3 text-lg leading-8 wrap-break-word text-foreground">
          {example.story.map((part, index) => (
            // Parts never reorder, so their position is a stable key.
            <StoryPart
              key={index}
              part={part}
              learningLanguage={learningLanguage}
            />
          ))}
        </blockquote>
        <figcaption className="mt-3 text-base leading-7 text-foreground">
          {rich(note, tags, values)}
        </figcaption>
      </figure>
    )
  }

  return (
    <Section width="narrow" className="py-12 sm:py-16">
      <Heading className="text-3xl sm:text-4xl">{title}</Heading>
      <Text variant="muted" className="mt-3 text-base">
        <time dateTime={updated}>
          {format(messages.updated, { date: calendarDate(updated) })}
        </time>
      </Text>

      <div className="mt-8 space-y-4">
        {intro.map((paragraph) => (
          <Text key={paragraph} className="text-lg leading-8">
            {rich(paragraph, tags, values)}
          </Text>
        ))}
      </div>

      {afterIntro}

      <nav
        aria-labelledby="article-contents"
        className="@container mt-10 rounded-xl border bg-card p-5 sm:p-6"
      >
        <Heading
          level={2}
          id="article-contents"
          size="4"
          weight="semibold"
          className="text-foreground-strong"
        >
          {messages.onThisPage}
        </Heading>
        <ol className="mt-2 grid gap-x-6 @[34rem]:grid-cols-2">
          {sections.map((section) => (
            <li key={section.id}>
              <a
                href={`#${section.id}`}
                className="inline-flex min-h-11 items-center py-2 text-base text-link underline-offset-4 hover:underline"
              >
                {section.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <div className="mt-12 space-y-12">
        {sections.map((section) => (
          <section key={section.id} aria-labelledby={section.id}>
            {/* The contents link here, so clear the sticky header. */}
            <Heading
              level={2}
              id={section.id}
              size="2"
              weight="semibold"
              className="scroll-mt-(--marketing-header-clearance)"
            >
              {section.title}
            </Heading>
            <div className="mt-4 space-y-4">{section.body.map(block)}</div>
          </section>
        ))}
      </div>
    </Section>
  )
}
