import type { JSX } from "react"
import { createFileRoute, Link } from "@tanstack/react-router"
import { createFormReducer } from "@workspace/core/form/form-reducer"
import { emailRequestSchema } from "@workspace/schemas/auth/account-email"
import { Button } from "@workspace/ui/components/button"
import { FormField } from "@/components/form-field"
import { FormRefusal } from "@/components/form-refusal"
import { requestPasswordReset } from "@/lib/auth"
import { safeReturnPath } from "@/lib/session"
import { useAuthForm, validateWith } from "@/lib/use-auth-form"
import { AuthFrame, authLinkClass } from "./-components/AuthFrame"
import { pageHead } from "@/lib/seo"

type ForgotSearch = {
  /** Where sign-in was going to lead, kept for the way back. */
  redirect?: string | undefined
}

// "Forgot password?" on /signin (#175). The answer never says whether the email has an account.
export const Route = createFileRoute("/_auth/forgot-password")({
  head: () => pageHead("/forgot-password"),
  validateSearch: (search: Record<string, unknown>): ForgotSearch => ({
    redirect: safeReturnPath(search.redirect),
  }),
  component: ForgotPassword,
})

const messages = {
  title: "Forgot your password?",
  lead: "Enter your email. We'll send you a link to choose a new password.",
  email: "Email address",
  submit: "Send link",
  submitting: "Sending…",
  sentTitle: "Check your inbox",
  sent: "If that email has an account, a link is on its way.",
  expires: "The link works for one hour.",
  spam: "Can't find it? Check your spam folder.",
  remembered: "Remembered it?",
  signIn: "Sign in",
} as const

type Field = "email"

const reducer = createFormReducer<Field>(validateWith(emailRequestSchema))

function ForgotPassword(): JSX.Element {
  const { redirect } = Route.useSearch()
  const { state, dispatch, submit, busy, fieldErrors } = useAuthForm(
    reducer,
    { email: "" },
    (fields) => requestPasswordReset(fields.email),
    async () => undefined
  )
  const sent = state.status === "success"

  return (
    <AuthFrame
      title={sent ? messages.sentTitle : messages.title}
      hero={{ page: "signIn" }}
      returnTo={redirect}
    >
      {sent ? (
        <div role="status" className="flex flex-col gap-3 text-base">
          <p>{messages.sent}</p>
          <p className="text-muted-foreground">{messages.expires}</p>
          <p className="text-muted-foreground">{messages.spam}</p>
        </div>
      ) : (
        <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
          <p className="text-base text-muted-foreground">{messages.lead}</p>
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

          <FormRefusal state={state} />

          <Button
            type="submit"
            variant="cta"
            size="touch-xl"
            className="mt-2 w-full"
            disabled={busy}
          >
            {busy ? messages.submitting : messages.submit}
          </Button>
        </form>
      )}

      <p className="mt-6 text-center text-base text-muted-foreground">
        {messages.remembered}{" "}
        <Link to="/signin" search={{ redirect }} className={authLinkClass}>
          {messages.signIn}
        </Link>
      </p>
    </AuthFrame>
  )
}
