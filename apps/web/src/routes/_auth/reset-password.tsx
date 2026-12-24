import type { JSX } from "react"
import { createFileRoute, Link } from "@tanstack/react-router"
import { createFormReducer } from "@workspace/core/form/form-reducer"
import { resetPasswordSchema } from "@workspace/schemas/auth/account-email"
import { PASSWORD_MIN_LENGTH } from "@workspace/schemas/auth/sign-up"
import { Button, buttonVariants } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"
import { FormField } from "@/components/form-field"
import { FormRefusal } from "@/components/form-refusal"
import { resetPassword } from "@/lib/auth"
import { confirmedPath } from "@/lib/confirm-email"
import { safeReturnPath } from "@/lib/session"
import { useAuthForm, validateWith } from "@/lib/use-auth-form"
import { AuthFrame, authLinkClass } from "./-components/AuthFrame"
import { pageHead } from "@/lib/seo"

type ResetSearch = {
  /** From the emailed link, through `/api/auth/reset-password/:token`. */
  token?: string | undefined
  /** Set by the API instead when the link had expired or was used. */
  error?: string | undefined
  /** Where a new learner was going, when the link also confirms their email (#393). */
  redirect?: string | undefined
}

// The reset email's link lands here with its token (#175).
export const Route = createFileRoute("/_auth/reset-password")({
  head: () => pageHead("/reset-password"),
  validateSearch: (search: Record<string, unknown>): ResetSearch => ({
    token:
      typeof search.token === "string" && search.token !== ""
        ? search.token
        : undefined,
    error: typeof search.error === "string" ? search.error : undefined,
    redirect: safeReturnPath(search.redirect),
  }),
  component: ResetPassword,
})

const messages = {
  title: "Choose a new password",
  newPassword: "New password",
  passwordHint: `Use ${String(PASSWORD_MIN_LENGTH)} or more characters. Include a capital letter, a lowercase letter and a symbol.`,
  submit: "Save new password",
  submitting: "Saving…",
  doneTitle: "Your password is changed",
  done: "We signed you out on every device and removed any passkeys. Sign in with your new password.",
  signIn: "Sign in",
  badTitle: "That link doesn't work",
  bad: "It may have expired, or it was already used.",
  askAgain: "Ask for a new link",
} as const

/** The page's one action, when it is a link: amber, full width. */
const linkButtonClass = cn(
  buttonVariants({ variant: "cta", size: "touch-xl" }),
  "mt-6 w-full"
)

type Field = "newPassword"

const reducer = createFormReducer<Field>(validateWith(resetPasswordSchema))

function ResetPassword(): JSX.Element {
  const { token, error, redirect } = Route.useSearch()
  if (token === undefined || error !== undefined) return <BadLink />
  return <ResetForm token={token} returnTo={redirect} />
}

function BadLink(): JSX.Element {
  return (
    <AuthFrame
      title={messages.badTitle}
      hero={{ page: "signIn" }}
      returnTo={undefined}
    >
      <p className="text-base">{messages.bad}</p>
      <Link to="/forgot-password" className={linkButtonClass}>
        {messages.askAgain}
      </Link>
    </AuthFrame>
  )
}

function ResetForm({
  token,
  returnTo,
}: {
  token: string
  returnTo: string | undefined
}): JSX.Element {
  const { state, dispatch, submit, busy, fieldErrors } = useAuthForm(
    reducer,
    { newPassword: "" },
    (fields) => resetPassword(token, fields.newPassword),
    async () => undefined
  )

  if (state.status === "success") {
    return (
      <AuthFrame
        title={messages.doneTitle}
        hero={{ page: "signIn" }}
        returnTo={undefined}
      >
        <p role="status" className="text-base">
          {messages.done}
        </p>
        <Link
          to="/signin"
          search={{
            // Through the confirmed page, which adds a new learner's course.
            redirect:
              returnTo === undefined ? undefined : confirmedPath(returnTo),
          }}
          className={linkButtonClass}
        >
          {messages.signIn}
        </Link>
      </AuthFrame>
    )
  }

  return (
    <AuthFrame
      title={messages.title}
      hero={{ page: "signIn" }}
      returnTo={undefined}
    >
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        <FormField
          id="newPassword"
          label={messages.newPassword}
          type="password"
          autoComplete="new-password"
          value={state.fields.newPassword}
          onChange={(value) => {
            dispatch({ type: "FIELD_CHANGED", field: "newPassword", value })
          }}
          hint={messages.passwordHint}
          errors={fieldErrors.newPassword}
          disabled={busy}
        />

        <FormRefusal state={state} />
        {state.status === "error" && state.code === "INVALID_TOKEN" ? (
          <Link to="/forgot-password" className={authLinkClass}>
            {messages.askAgain}
          </Link>
        ) : null}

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
    </AuthFrame>
  )
}
