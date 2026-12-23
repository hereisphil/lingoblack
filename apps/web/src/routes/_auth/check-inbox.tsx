import type { JSX } from "react"
import { createFileRoute, Link } from "@tanstack/react-router"
import { createFormReducer } from "@workspace/core/form/form-reducer"
import { emailRequestSchema } from "@workspace/schemas/auth/account-email"
import { Button } from "@workspace/ui/components/button"
import { FormField } from "@/components/form-field"
import { FormRefusal } from "@/components/form-refusal"
import { resendConfirmation } from "@/lib/auth"
import { confirmedPath, rememberedAddress } from "@/lib/confirm-email"
import { useFormatters } from "@/lib/formatters"
import { safeReturnPath } from "@/lib/session"
import { useAuthForm, validateWith } from "@/lib/use-auth-form"
import { AuthFrame, authLinkClass } from "./-components/AuthFrame"
import { pageHead } from "@/lib/seo"

type CheckInboxSearch = {
  /** Where the learner goes once confirmed: a path on this site. */
  redirect?: string | undefined
}

// After sign-up, or a sign-in before confirming: the link is on its way (#175).
export const Route = createFileRoute("/_auth/check-inbox")({
  head: () => pageHead("/check-inbox"),
  validateSearch: (search: Record<string, unknown>): CheckInboxSearch => ({
    redirect: safeReturnPath(search.redirect),
  }),
  component: CheckInbox,
})

const messages = {
  title: "Check your inbox",
  sentTo: "We sent a link to <email>{email}</email>.",
  sent: "We sent a link to your email address.",
  tap: "Tap it to confirm your email and start learning.",
  expires: "The link works for one hour.",
  spam: "Can't find it? Check your spam folder.",
  email: "Email address",
  resend: "Send a new link",
  resending: "Sending…",
  resent: "Sent! Check your inbox again.",
  wrongAddress: "Wrong address?",
  differentEmail: "Use a different email",
  haveAccount: "Already have an account?",
  signIn: "Sign in",
} as const

type Field = "email"

const reducer = createFormReducer<Field>(validateWith(emailRequestSchema))

function CheckInbox(): JSX.Element {
  const { redirect } = Route.useSearch()
  const { rich } = useFormatters()
  // Known when this tab just signed up or in; after a reload, asked again.
  const address = rememberedAddress()
  const { state, dispatch, submit, busy, fieldErrors } = useAuthForm(
    reducer,
    { email: address ?? "" },
    (fields) => resendConfirmation(fields.email, confirmedPath(redirect)),
    async () => undefined
  )

  return (
    <AuthFrame
      title={messages.title}
      hero={{ page: "signIn" }}
      returnTo={redirect}
    >
      <div className="flex flex-col gap-3 text-base">
        <p>
          {address === null
            ? messages.sent
            : rich(
                messages.sentTo,
                {
                  email: (chunk) => (
                    <strong className="font-semibold break-all">{chunk}</strong>
                  ),
                },
                { email: address }
              )}
        </p>
        <p>{messages.tap}</p>
        <p className="text-muted-foreground">{messages.expires}</p>
        <p className="text-muted-foreground">{messages.spam}</p>
      </div>

      <form className="mt-6 flex flex-col gap-4" onSubmit={submit} noValidate>
        {address === null ? (
          <FormField
            id="email"
            label={messages.email}
            type="email"
            autoComplete="email"
            value={state.fields.email}
            onChange={(value) => {
              dispatch({ type: "FIELD_CHANGED", field: "email", value })
            }}
            errors={fieldErrors.email}
            disabled={busy}
          />
        ) : null}

        <FormRefusal state={state} />
        {state.status === "success" ? (
          <p role="status" className="text-base font-semibold">
            {messages.resent}
          </p>
        ) : null}

        <Button
          type="submit"
          variant="outline"
          size="touch-xl"
          className="w-full"
          disabled={busy}
        >
          {state.status === "submitting" ? messages.resending : messages.resend}
        </Button>
      </form>

      {/* Both show for everyone, so neither says who has an account (#363). */}
      <p className="mt-6 text-center text-base text-muted-foreground">
        {messages.wrongAddress}{" "}
        <Link to="/signup" search={{ redirect }} className={authLinkClass}>
          {messages.differentEmail}
        </Link>
      </p>
      <p className="mt-2 text-center text-base text-muted-foreground">
        {messages.haveAccount}{" "}
        <Link to="/signin" search={{ redirect }} className={authLinkClass}>
          {messages.signIn}
        </Link>
      </p>
    </AuthFrame>
  )
}
