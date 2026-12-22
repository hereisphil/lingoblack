import { createFileRoute } from "@tanstack/react-router"
import { NotFound } from "@/components/not-found"
import { NOT_FOUND_SEO, seoHead } from "@/lib/seo"

// Every address no other route matches. A route of its own, so the screen can
// say `noindex`: the root's notFoundComponent has no `head` (#212).
export const Route = createFileRoute("/$")({
  head: () => seoHead(NOT_FOUND_SEO),
  component: NotFound,
})
