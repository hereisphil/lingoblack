import type { JSX } from "react"
import { createFileRoute } from "@tanstack/react-router"
import { ArticlePage } from "./-components/ArticlePage"
import { BRAND } from "@workspace/schemas/brand"
import { pageHead } from "@/lib/seo"

export const Route = createFileRoute("/_marketing/contact")({
  head: () => pageHead("/contact"),
  component: Contact,
})

const links = {
  // The Zoho inbox (#333), the address the legal pages and every account email give.
  email: "mailto:phil@lingoblack.com",
  issues: "https://github.com/hereisphil/lingoblack/issues",
  security: "https://github.com/hereisphil/lingoblack/security/advisories/new",
} as const

/** What each request gets, and how fast, is docs/maintenance-plan.md, "5.2 Answer the contact inbox". */
const messages = {
  title: `Contact ${BRAND.name}`,
  updated: "2026-12-31",
  intro: ["Email <email>phil@lingoblack.com</email>."],
  sections: [
    {
      id: "bugs",
      title: "How do I report a bug?",
      body: [
        "Signed in? Choose <strong>Send feedback</strong> in the app.",
        "It sends the page you were on with your note.",
        "You can also email, or open an issue on <issues>GitHub</issues>.",
      ],
    },
    {
      id: "security",
      title: "How do I report a security problem?",
      body: [
        "Please report it privately, not as a public issue.",
        "Use <security>GitHub’s private report form</security>.",
        "No GitHub account? Email instead.",
      ],
    },
    {
      id: "data",
      title: "How do I ask about my data?",
      body: [
        "You can ask for a copy of your data, or to delete your account.",
        "Email from the address on your account. You get a reply within 30 days.",
        "The <privacy>Privacy Policy</privacy> lists what is stored, and your rights.",
      ],
    },
    {
      id: "reports",
      title: "How do I report a copyright or conduct problem?",
      body: [
        "The <terms>Terms of Service</terms> say what a copyright notice needs.",
        "The <conduct>Code of Conduct</conduct> says what a mnemonic may not be.",
        "Send either report to the same address.",
      ],
    },
  ],
} as const

function Contact(): JSX.Element {
  return (
    <ArticlePage
      title={messages.title}
      updated={messages.updated}
      intro={messages.intro}
      sections={messages.sections}
      links={links}
    />
  )
}
