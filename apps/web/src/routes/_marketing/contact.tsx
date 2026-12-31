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
  intro: [
    "Email <email>phil@lingoblack.com</email>. It is the one address for everything.",
    "One person reads it, and answers.",
  ],
  sections: [
    {
      id: "who",
      title: "Who reads my email?",
      body: [
        `Phillip Cantu builds ${BRAND.name}, and reads every email.`,
        "There is no support team. An answer can take a few days.",
        "The <about>About page</about> says more about who builds it, and why.",
      ],
    },
    {
      id: "what",
      title: "What can I write about?",
      body: [
        {
          list: [
            `<strong>A question.</strong> How ${BRAND.name} works, or what comes next.`,
            "<strong>Your account.</strong> If you can’t sign in, write from your account’s email address.",
            "<strong>A mistake in a course.</strong> A wrong meaning, a typo, or a story that misleads.",
            "<strong>An idea.</strong> A course you want, or something that would help you learn.",
            "<strong>Press and partnerships.</strong> Teachers, writers and other builders are welcome.",
          ],
        },
      ],
    },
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
        "Please report it privately, never in a public issue.",
        "Use <security>GitHub’s private report form</security>. Only the maintainer sees it.",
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
