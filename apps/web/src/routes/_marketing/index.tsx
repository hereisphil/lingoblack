import type { JSX } from "react"
import { createFileRoute } from "@tanstack/react-router"
import { AnywhereBand } from "./-components/AnywhereBand"
import { ClosingBand } from "./-components/ClosingBand"
import { Faq } from "./-components/Faq"
import { Hero } from "./-components/Hero"
import { HowItWorks } from "./-components/HowItWorks"
import { PracticeWays } from "./-components/PracticeWays"
import { StatsStrip } from "./-components/StatsStrip"
import { StoryQuote } from "./-components/StoryQuote"
import { StudyModes } from "./-components/StudyModes"
import { pageHead } from "@/lib/seo"

export const Route = createFileRoute("/_marketing/")({
  head: () => pageHead("/"),
  component: Index,
})

/** The homepage (#292): the hero and its demo, then the proof, in the order of the approved mockup. */
function Index(): JSX.Element {
  return (
    <>
      <Hero />
      <StatsStrip />
      <HowItWorks />
      <PracticeWays />
      <StoryQuote />
      <StudyModes />
      <AnywhereBand />
      <Faq />
      <ClosingBand />
    </>
  )
}
