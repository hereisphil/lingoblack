import type { JSX } from "react"
import { createFileRoute, Link } from "@tanstack/react-router"
import { Heading } from "@workspace/ui/components/heading"
import { Section } from "@workspace/ui/components/section"
import { Text } from "@workspace/ui/components/text"
import { BRAND } from "@workspace/schemas/brand"
import { pageHead } from "@/lib/seo"

export const Route = createFileRoute("/_marketing/blog")({
  head: () => pageHead("/blog"),
  component: Blog,
})

const messages = {
  title: "Blog",
  lead: "Guides on making words stick, and on how reviews are planned.",
  guidesHeading: "Guides",
  comparisonsHeading: "Comparisons",
  guides: [
    {
      to: "/blog/how-to-remember-spanish-words",
      title: "How to remember Spanish words",
      summary:
        "The keyword method, with five worked examples from Spanish Starter.",
    },
    {
      to: "/blog/how-to-remember-french-words",
      title: "How to remember French words",
      summary:
        "Start from the sound, not the spelling. Five examples from French Starter.",
    },
    {
      to: "/blog/fsrs-explained",
      title: "FSRS explained",
      summary: `What the FSRS algorithm is, and how ${BRAND.name} uses it.`,
    },
  ],
  comparisons: [
    {
      to: "/alternatives/memrise",
      title: "A Memrise alternative built around mnemonics",
      summary: "What mems were, what is here today, and what is not built yet.",
    },
    {
      to: "/alternatives/anki",
      title: "An Anki alternative for language learning",
      summary:
        "The same scheduler with less setup, and who should stay on Anki.",
    },
  ],
} as const

type Entry = (typeof messages)["guides" | "comparisons"][number]

function Entries({
  id,
  heading,
  entries,
}: {
  id: string
  heading: string
  entries: readonly Entry[]
}): JSX.Element {
  return (
    <section aria-labelledby={id} className="mt-10">
      <Heading level={2} id={id} size="3" weight="semibold">
        {heading}
      </Heading>
      <ul className="mt-4 divide-y rounded-xl border bg-card">
        {entries.map((entry) => (
          <li key={entry.to}>
            {/* The whole row is the link, so the target is as tall as the row. */}
            <Link
              to={entry.to}
              className="flex min-h-11 flex-col gap-1 p-5 hover:bg-accent sm:p-6"
            >
              <span className="text-lg font-semibold wrap-break-word text-link">
                {entry.title}
              </span>
              <span className="text-base wrap-break-word text-foreground">
                {entry.summary}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Blog(): JSX.Element {
  return (
    <Section width="narrow" className="py-12 sm:py-16">
      <Heading className="text-3xl sm:text-4xl">{messages.title}</Heading>
      <Text className="mt-4 text-lg leading-8">{messages.lead}</Text>
      <Entries
        id="guides"
        heading={messages.guidesHeading}
        entries={messages.guides}
      />
      <Entries
        id="comparisons"
        heading={messages.comparisonsHeading}
        entries={messages.comparisons}
      />
    </Section>
  )
}
