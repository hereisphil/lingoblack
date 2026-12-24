import type { JSX } from "react"
import { createFileRoute, Link, redirect } from "@tanstack/react-router"
import { createFormReducer } from "@workspace/core/form/form-reducer"
import { emailRequestSchema } from "@workspace/schemas/auth/account-email"
import { Button, buttonVariants } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"
import { FormField } from "@/components/form-field"
import { FormRefusal } from "@/components/form-refusal"
import { resendConfirmation } from "@/lib/auth"
import { confirmedPath } from "@/lib/confirm-email"
import {
  saveFirstAnswers,
  settleFirstAnswers,
  signUpFollowsFirstWords,
} from "@/lib/first-answers"
import { addFirstCourse } from "@/lib/first-course"
import { track } from "@/lib/analytics"
import { coursesQuery, sessionQuery } from "@/lib/queries"
import {
  courseIdOf,
  HOME_PATH,
  safeReturnPath,
  startSession,
} from "@/lib/session"
import { useAuthForm, validateWith } from "@/lib/use-auth-form"
import { AuthFrame } from "./-components/AuthFrame"
import { pageHead } from "@/lib/seo"

type ConfirmedSearch = {
  /** Where the learner was going when they signed up: a path on this site. */
  redirect?: string | undefined
  /** Set by the API when the link had expired or didn't work. */
  error?: string | undefined
}

/**
 * Where a confirmation link lands (#175). It opens no session (#393): this asks
 * for a sign-in, then goes on from here. A Google sign-up arrives signed in.
 */
export const Route = createFileRoute("/_auth/email-confirmed")({
  head: () => pageHead("/email-confirmed"),
  validateSearch: (search: Record<string, unknown>): ConfirmedSearch => ({
    redirect: safeReturnPath(search.redirect),
    error: typeof search.error === "string" ? search.error : undefined,
  }),
  beforeLoad: async ({ context, search }) => {
    if (search.error !== undefined) return
    await startSession(context.queryClient)
    const viewer =
      context.queryClient.getQueryData(sessionQuery.queryKey) ?? null
    if (viewer === null) return
    // No courses yet means a first confirmation, not the link opened again.
    const courses = await context.queryClient
      .fetchQuery(coursesQuery)
      .catch(() => null)
    if (courses?.length === 0) {
      // Google sign-up lands here too (#107).
      const courseId = courseIdOf(search.redirect)
      track({
        name: "signup_completed",
        properties: {
          course_id: courseId ?? "",
          // Read before the answers are saved, which clears them (#388).
          after_first_words: signUpFollowsFirstWords(courseId),
        },
      })
      // A new account's first signed-in moment: its visitor's first words are saved (#387). Before the course
      // is added, so they are the account's by the time it stops looking new.
      await saveFirstAnswers(context.queryClient, viewer.id, courseId)
      if (courseId !== null) {
        await addFirstCourse(context.queryClient, courseId)
      }
    } else {
      // An account from before, whose visitor's answers are dropped. Or this page again, for answers it took already.
      await settleFirstAnswers(context.queryClient, viewer.id)
    }
    throw redirect({ href: search.redirect ?? HOME_PATH, replace: true })
  },
  component: EmailConfirmed,
})

const messages = {
  doneTitle: "Your email is confirmed!",
  done: "Sign in to start learning.",
  signIn: "Sign in",
  badTitle: "That link doesn't work",
  bad: "It may have expired. We can send you a new one.",
  email: "Email address",
  resend: "Send a new link",
  resending: "Sending…",
  resent: "Sent! Check your inbox.",
} as const

const linkButtonClass = cn(
  buttonVariants({ variant: "cta", size: "touch-xl" }),
  "mt-6 w-full"
)

function EmailConfirmed(): JSX.Element {
  const { redirect: returnTo, error } = Route.useSearch()
  // Confirmed. Back here once signed in, so the first course is still added.
  if (error === undefined) {
    return (
      <AuthFrame
        title={messages.doneTitle}
        hero={{ page: "signIn" }}
        returnTo={returnTo}
      >
        <p className="text-base">{messages.done}</p>
        <Link
          to="/signin"
          search={{ redirect: confirmedPath(returnTo) }}
          className={linkButtonClass}
        >
          {messages.signIn}
        </Link>
      </AuthFrame>
    )
  }
  return <ExpiredLink returnTo={returnTo} />
}

type Field = "email"

const reducer = createFormReducer<Field>(validateWith(emailRequestSchema))

function ExpiredLink({
  returnTo,
}: {
  returnTo: string | undefined
}): JSX.Element {
  const { state, dispatch, submit, busy, fieldErrors } = useAuthForm(
    reducer,
    { email: "" },
    (fields) => resendConfirmation(fields.email, confirmedPath(returnTo)),
    async () => undefined
  )

  return (
    <AuthFrame
      title={messages.badTitle}
      hero={{ page: "signIn" }}
      returnTo={returnTo}
    >
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        <p className="text-base">{messages.bad}</p>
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
        {state.status === "success" ? (
          <p role="status" className="text-base font-semibold">
            {messages.resent}
          </p>
        ) : null}

        <Button
          type="submit"
          variant="cta"
          size="touch-xl"
          className="mt-2 w-full"
          disabled={busy}
        >
          {state.status === "submitting" ? messages.resending : messages.resend}
        </Button>
      </form>
    </AuthFrame>
  )
}
