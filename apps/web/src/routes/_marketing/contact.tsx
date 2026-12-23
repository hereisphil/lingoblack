import type { JSX } from "react"
import { createFileRoute } from "@tanstack/react-router"
import { ComingSoon } from "./-components/ComingSoon"
import { pageHead } from "@/lib/seo"

export const Route = createFileRoute("/_marketing/contact")({
  head: () => pageHead("/contact"),
  component: Contact,
})

function Contact(): JSX.Element {
  return (
    <ComingSoon title="Contact">
      We&apos;d love to hear from you. This page is coming soon.
    </ComingSoon>
  )
}
