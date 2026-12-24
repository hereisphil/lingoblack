import type { JSX } from "react"
import { createFileRoute } from "@tanstack/react-router"
import { AtAGlance } from "./-components/AtAGlance"
import { ComingSoon } from "./-components/ComingSoon"
import { BRAND } from "@workspace/schemas/brand"
import { pageHead } from "@/lib/seo"

export const Route = createFileRoute("/_marketing/about")({
  head: () => pageHead("/about"),
  component: About,
})

function About(): JSX.Element {
  return (
    <>
      <ComingSoon title="About">
        Learn more about {BRAND.name} and our mission. This page is coming soon.
      </ComingSoon>
      <AtAGlance />
    </>
  )
}
