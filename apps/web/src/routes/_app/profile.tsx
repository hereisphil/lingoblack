import type { JSX, ReactNode } from "react"
import { createFileRoute } from "@tanstack/react-router"
import { Heading } from "@workspace/ui/components/heading"
import { useViewer } from "@/components/session-provider"
import { useFormatters } from "@/lib/formatters"
import {
  passkeysQuery,
  signInAccountsQuery,
  signInMethodsQuery,
  type ViewerPlan,
} from "@/lib/queries"
import {
  accountCardClass as cardClass,
  accountPageClass as pageClass,
} from "./-components/account-layout"
import { NameSection } from "./-components/NameForm"
import { PasswordSection } from "./-components/PasswordForm"
import {
  DevicesSection,
  GoogleSection,
  PasskeySection,
  useHasPassword,
} from "./-components/SignInSections"
import { pageHead } from "@/lib/seo"

const messages = {
  heading: "Your profile",
  account: "Account",
  email: "Email",
  // Changing it safely needs a verification email (#175).
  emailNote: "You can't change your email yet.",
  plan: "Plan",
  plans: {
    free: "Free during the beta",
    pro: "Pro",
  } satisfies Record<ViewerPlan, string>,
  joined: "Joined",
} as const

type ProfileSearch = {
  /** Why connecting Google failed, from Google's way back (#107). */
  error?: string | undefined
}

export const Route = createFileRoute("/_app/profile")({
  head: () => pageHead("/profile"),
  validateSearch: (search: Record<string, unknown>): ProfileSearch => ({
    error: typeof search.error === "string" ? search.error : undefined,
  }),
  // Loaded first, so the Password and Passkeys cards never pop in (#107).
  loader: async ({ context: { queryClient } }) => {
    await Promise.all([
      queryClient.prefetchQuery(signInMethodsQuery),
      queryClient.prefetchQuery(passkeysQuery),
    ])
    if (queryClient.getQueryData(signInMethodsQuery.queryKey)?.google) {
      await queryClient.prefetchQuery(signInAccountsQuery)
    }
  },
  component: Profile,
})

/** The learner's account: who they are here, and what they can change (#244). */
function Profile(): JSX.Element {
  const { error } = Route.useSearch()
  // A learner who signed up with Google has no password to change (#107).
  const hasPassword = useHasPassword()

  return (
    <div className={pageClass}>
      <Heading>{messages.heading}</Heading>
      <AccountDetails />
      <NameSection className={cardClass} />
      {hasPassword === true ? <PasswordSection className={cardClass} /> : null}
      <PasskeySection className={cardClass} />
      <GoogleSection className={cardClass} googleError={error} />
      <DevicesSection className={cardClass} />
    </div>
  )
}

function AccountDetails(): JSX.Element {
  const viewer = useViewer()
  const { day } = useFormatters()

  return (
    <section aria-labelledby="account-heading" className={cardClass}>
      <Heading id="account-heading" level={2} size="3">
        {messages.account}
      </Heading>
      <dl className="mt-4 grid gap-4 @[30rem]:grid-cols-[8rem_1fr]">
        <Detail term={messages.email}>
          <span className="break-words">{viewer.email}</span>
          <span className="block text-muted-foreground">
            {messages.emailNote}
          </span>
        </Detail>
        <Detail term={messages.plan}>{messages.plans[viewer.plan]}</Detail>
        <Detail term={messages.joined}>
          <time dateTime={viewer.joinedAt}>
            {day(new Date(viewer.joinedAt))}
          </time>
        </Detail>
      </dl>
    </section>
  )
}

/** One row of the account details: a short label, then its value. */
function Detail({
  term,
  children,
}: {
  term: string
  children: ReactNode
}): JSX.Element {
  return (
    <div className="grid gap-1 @[30rem]:col-span-2 @[30rem]:grid-cols-subgrid @[30rem]:items-baseline">
      <dt className="text-sm font-semibold">{term}</dt>
      <dd className="min-w-0 text-base">{children}</dd>
    </div>
  )
}
