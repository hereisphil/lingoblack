import type { JSX } from "react"
import { createFileRoute } from "@tanstack/react-router"
import { ComingSoon } from "./-components/ComingSoon"
import { pageHead } from "@/lib/seo"

export const Route = createFileRoute("/_marketing/blog")({
  head: () => pageHead("/blog"),
  component: Blog,
})

function Blog(): JSX.Element {
  return (
    <ComingSoon title="Blog">
      Articles and updates are on the way. Check back soon.
    </ComingSoon>
  )
}
