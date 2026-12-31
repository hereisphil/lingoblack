import type { JSX } from "react"
import { createFileRoute } from "@tanstack/react-router"
import { LegalPage } from "./-components/LegalPage"
import { BRAND } from "@workspace/schemas/brand"
import { pageHead } from "@/lib/seo"

export const Route = createFileRoute("/_marketing/privacy")({
  head: () => pageHead("/privacy"),
  component: Privacy,
})

/**
 * Every promise here is backed by code: the tables in apps/api/src/db/schema.ts
 * and the daily cleanup in apps/api/src/lib/cleanup.ts. See docs/security.md.
 */
const messages = {
  title: "Privacy Policy",
  updated: "2026-12-31",
  intro: [
    `This page explains what ${BRAND.name} stores about you, why, and how long.`,
    `We collect only what ${BRAND.name} needs to work. We never sell your data.`,
  ],
  sections: [
    {
      id: "what-we-collect",
      title: "What we collect",
      body: [
        "<strong>Your account.</strong> When you sign up, we store:",
        {
          list: [
            "The name you choose. Other learners will see it under mnemonics you share, once you can share them.",
            "Your email address, and whether you confirmed it",
            "Your password, only as a scrambled hash. We never see the password itself.",
            `The language you use ${BRAND.name} in`,
            "When you used your invite code, and which batch of codes it came from, such as a meetup or a class. The code itself is stored only as a hash.",
          ],
        },
        "<strong>Signing in with Google.</strong> If you use Google, we store your Google account’s ID.",
        "Google also sends your name and email. We keep none of Google’s access keys.",
        "<strong>Passkeys.</strong> If you add a passkey, we store its public key and when you added it.",
        "We also store which password manager made it, when it says.",
        "Your fingerprint or face never leaves your device.",
        "<strong>Your learning.</strong> As you study, we store:",
        {
          list: [
            "The courses you add, and when you added them",
            "For each word, how well you know it and its next review",
            "A log of every review: the word, how it went, when, and how long you took",
            "For a word you type, which kinds of slip it had, such as a missing accent",
            "Which quarter hours you studied in, to count your days of study",
            "Your learning settings: new words a day, whether words play on their own, Classroom mode, how you grade words and strict spelling",
          ],
        },
        "We do not store the answers you type.",
        "<strong>Your mnemonics.</strong> You can’t share your own mnemonics yet. When you can, the ones you share are stored with your name.",
        "<strong>Feedback.</strong> We store notes you send us, with your account.",
        "We also store the page you were on, and the face you picked, if any.",
        "In a study session, we also store the course and the word on screen.",
        "<strong>Signing in.</strong> Each browser you sign in on gets a session. It holds a cookie, your IP address and your browser’s name.",
        "<strong>Emails.</strong> We email you only about your account.",
        "That is, links to confirm your email or reset your password.",
        "You also get one welcome email. We never send marketing emails.",
        "If someone tries to sign up with your email, we tell you.",
        "<strong>Emails you send us.</strong> If you email us, we keep your message and your email address. We use them to answer you.",
        "<strong>Stopping abuse.</strong> Some actions count requests per IP address, to stop attacks. They are sign-up, sign-in, password resets, saving reviews, sending feedback, and adding or browsing courses. Browsing is public, so this includes visitors without an account.",
        "We also count the emails each address gets. We keep only a scrambled hash of the address.",
        "<strong>Visits.</strong> We count visits to understand how people find and use the site. We also count whether a study session is started and finished, with or without an account, and whether a new account follows a course’s first words. We do this without analytics cookies, and without knowing who you are.",
        "<strong>On your device.</strong> Your browser remembers your light or dark theme. It also remembers that you were signed in, so the page can show the right header at once. It never notes who you are, and signing out removes it. Both stay on your device.",
        "If you study a course’s first words before you have an account, your browser keeps your answers for up to 3 hours: which words, how each one went, and when. It never keeps what you typed. If you make an account in that time, in the same browser, they are saved to it and removed from your device. If you don’t, they are removed.",
        "Your invite code is kept in this browser tab, so you can sign up again if you mistyped your email. It is removed when you open your account or close the tab.",
      ],
    },
    {
      id: "what-we-do-not-do",
      title: "What we do not do",
      body: [
        {
          list: [
            "We do not sell or share your personal information.",
            "We do not show ads.",
            "We do not use cookies from other companies.",
          ],
        },
      ],
    },
    {
      id: "why",
      title: "Why we use it",
      body: [
        {
          list: [
            "To run your account and keep you signed in",
            "To plan your reviews and show your progress",
            "To show your name with the mnemonics you share",
            "To keep accounts safe and stop attacks",
            `To understand how people find and use ${BRAND.name}`,
            `To read your feedback and make ${BRAND.name} better`,
            "To answer you when you email us",
          ],
        },
        `Under the GDPR, we need the first three to provide ${BRAND.name}.`,
        `Keeping ${BRAND.name} safe, and understanding how people find and use it, are our legitimate interests.`,
        "Reading the feedback you send is a legitimate interest too. So is answering your emails.",
      ],
    },
    {
      id: "who-else",
      title: "Who else sees it",
      body: [
        `<strong>Cloudflare</strong> hosts ${BRAND.name}’s servers and database. It handles your data only to run ${BRAND.name} for us.`,
        "Cloudflare also sends our account emails, through Cloudflare Email Service.",
        "<strong>Zoho Mail</strong> (United States) holds the inbox for <email>{email}</email>. It receives what you send there: your message and your email address. Your reply to one of our emails arrives there too.",
        "<strong>Have I Been Pwned</strong> checks new passwords against known data breaches. We send only the first five characters of a hash of it. The service never learns your password or your email.",
        `<strong>Google</strong>, if you sign in with Google. Google learns that you signed in to ${BRAND.name}.`,
        "<strong>PostHog</strong> (European Union) receives the page you visit, the referrer, and the device type. It does not receive your name, email, or answers you type. Requests go through our own servers first, so your sign-in cookie never reaches PostHog.",
        "<strong>Other learners</strong> will see your name and the mnemonics you share, once you can share them. They never see your email, your study history or your feedback.",
        "We share data with the authorities only when the law requires it.",
      ],
    },
    {
      id: "how-long",
      title: "How long we keep it",
      body: [
        {
          list: [
            "Your account and learning data: until you delete your account",
            "An account whose email was never confirmed: until you delete it, or its invite code makes another account",
            "A session: until you sign out, or 7 days after your last visit. We delete it within a day after that.",
            "A link to confirm your email or reset your password: 1 hour. We delete it within a day after that.",
            "Feedback you send: 30 days, or until you delete your account",
            "Emails you send us: until you ask us to delete them",
            "Request counts with your IP address: deleted within 2 days of your last request",
            "Visit counts in PostHog: up to 1 year",
            "Database backups: up to 30 days",
          ],
        },
        "If you delete your account, mnemonics you shared stay without your name. Ask us, and we will delete them too.",
      ],
    },
    {
      id: "your-rights",
      title: "Your rights",
      body: [
        "Wherever you live, you can ask us to:",
        {
          list: [
            "Send you a copy of your data",
            "Correct something that is wrong",
            "Delete your account and your data",
            "Stop using your data for a purpose you object to",
          ],
        },
        "Email <email>{email}</email> from the address on your account. We reply within 30 days.",
        "There is no delete button yet. Until there is, we delete accounts by hand.",
        "Deleting your account removes your sessions, passkeys, Google connection, courses, progress, review log, settings and feedback.",
        "You can also complain to your local data protection authority.",
      ],
    },
    {
      id: "children",
      title: "Children",
      body: [
        `${BRAND.name} is for people 13 and older. We do not knowingly collect data from children under 13.`,
        "Think a child under 13 has an account? Email <email>{email}</email>, and we will delete it.",
      ],
    },
    {
      id: "security",
      title: "Keeping your data safe",
      body: [
        `${BRAND.name} only works over an encrypted connection. Passwords are stored as hashes, never as text.`,
        "Your sign-in cookie cannot be read by scripts on the page.",
        "No system is perfectly safe. If a breach affects you, we will tell you.",
      ],
    },
    {
      id: "where",
      title: "Where your data is",
      body: [
        "Cloudflare’s servers are around the world, including the United States.",
        "Your data may be stored or handled outside your country.",
      ],
    },
    {
      id: "changes",
      title: "Changes to this policy",
      body: [
        `We may update this policy as ${BRAND.name} changes. The date at the top shows the latest version.`,
        "We will email you about important changes before they take effect.",
      ],
    },
    {
      id: "contact",
      title: "Contact us",
      body: [
        "Questions about your privacy? Email <email>{email}</email>.",
        `${BRAND.name} is run by Phillip Cantu in Arizona, USA. Our <terms>Terms of Service</terms> apply too.`,
      ],
    },
  ],
} as const

function Privacy(): JSX.Element {
  return (
    <LegalPage
      title={messages.title}
      updated={messages.updated}
      intro={messages.intro}
      sections={messages.sections}
    />
  )
}
