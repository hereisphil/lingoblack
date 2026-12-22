import type { JSX, ReactNode } from "react"
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router"
import { useQueryClient } from "@tanstack/react-query"
import { createFormReducer } from "@workspace/core/form/form-reducer"
import { signInSchema, type SignInInput } from "@workspace/schemas/auth/sign-in"
import { Button } from "@workspace/ui/components/button"
import { signIn, type AuthResult } from "@/lib/auth"
import { confirmedPath, rememberAddress } from "@/lib/confirm-email"
import {
  courseIdOf,
  HOME_PATH,
  redirectViewer,
  safeReturnPath,
  startSession,
} from "@/lib/session"
import { AuthFrame, authLinkClass } from "./-components/AuthFrame"
import { AuthPreviewSwitcher } from "./-components/AuthPreviewSwitcher"
import { SignInMethods } from "./-components/SignInMethods"
import {
  neverAnswers,
  previewState,
  signInPreviewNames,
  signInPreviews,
  type SignInPreviewName,
} from "./-components/auth-previews"
import { FormField } from "@/components/form-field"
import { FormRefusal } from "@/components/form-refusal"
import { isPreviewName } from "@/lib/preview-name"
import { signInMethodsQuery } from "@/lib/queries"
import { useAuthForm, validateWith } from "@/lib/use-auth-form"
import { BRAND } from "@workspace/schemas/brand"
import { pageHead } from "@/lib/seo"

type AuthSearch = {
  /** Where to go once signed in: a path on this site, checked by `safeReturnPath`. */
  redirect?: string | undefined
  /** A development-only snapshot of the form (`auth-previews.ts`). */
  preview?: SignInPreviewName | undefined
  /** Why Google sign-in failed, from Google's way back (#107). */
  error?: string | undefined
}

/** This page again, keeping where the learner was going: Google's error landing. */
function signInPath(redirect: string | undefined): string {
  return redirect === undefined
    ? "/signin"
    : `/signin?${new URLSearchParams({ redirect }).toString()}`
}

export const Route = createFileRoute("/_auth/signin")({
  head: () => pageHead("/signin"),
  validateSearch: (search: Record<string, unknown>): AuthSearch => ({
    redirect: safeReturnPath(search.redirect),
    preview:
      import.meta.env.PREVIEWS &&
      isPreviewName(signInPreviewNames, search.preview)
        ? search.preview
        : undefined,
    error: typeof search.error === "string" ? search.error : undefined,
  }),
  // A preview opens even when signed in, so it can be checked any time.
  beforeLoad: (args) =>
    import.meta.env.PREVIEWS && args.search.preview !== undefined
      ? undefined
      : redirectViewer(args, args.search.redirect),
  // Before the page shows, so the Google button never pops in under the form.
  loaderDeps: ({ search }) => ({ preview: search.preview }),
  // A preview never asks the API anything, so it skips this too.
  loader: ({ context, deps }) =>
    deps.preview === undefined
      ? context.queryClient.prefetchQuery(signInMethodsQuery)
      : undefined,
  component: SignIn,
})

const messages = {
  title: "Welcome!",
  email: "Email address",
  password: "Password",
  forgotPassword: "Forgot password?",
  submit: "Sign in",
  submitting: "Signing in…",
  noAccount: `New to ${BRAND.name}?`,
  createAccount: "Create an account",
} as const

type Field = "email" | "password"

const reducer = createFormReducer<Field>(validateWith(signInSchema))
const emptyForm = { email: "", password: "" }

function SignIn(): JSX.Element {
  const { preview } = Route.useSearch()
  if (import.meta.env.PREVIEWS && preview !== undefined) {
    return (
      <SignInForm
        key={preview}
        preview={preview}
        switcher={
          <AuthPreviewSwitcher
            previews={signInPreviews}
            names={signInPreviewNames}
            current={preview}
            renderLink={(name, props) => (
              <Link
                from={Route.fullPath}
                to="."
                search={(search) => ({ ...search, preview: name })}
                {...props}
              />
            )}
          />
        }
      />
    )
  }
  return <SignInForm />
}

function SignInForm({
  preview,
  switcher,
}: {
  preview?: SignInPreviewName
  /** The `?preview=` switcher, over the form. Development only. */
  switcher?: ReactNode
}): JSX.Element {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { redirect, error } = Route.useSearch()
  const seeded =
    import.meta.env.PREVIEWS && preview !== undefined
      ? signInPreviews[preview]
      : undefined
  // An email not confirmed yet: the API sent a new link, so say where (#175).
  const send = async (fields: SignInInput): Promise<AuthResult> => {
    const result = await signIn(fields, confirmedPath(redirect))
    if (!result.ok && result.code === "EMAIL_NOT_VERIFIED") {
      rememberAddress(fields.email)
      await navigate({ to: "/check-inbox", search: { redirect } })
    }
    return result
  }
  const { state, dispatch, submit, busy, fieldErrors } = useAuthForm(
    reducer,
    emptyForm,
    seeded === undefined ? send : neverAnswers,
    signedIn,
    seeded === undefined ? undefined : previewState(reducer, emptyForm, seeded)
  )
  async function signedIn(): Promise<void> {
    await startSession(queryClient)
    await navigate({ href: redirect ?? HOME_PATH, replace: true })
  }

  return (
    <AuthFrame
      title={messages.title}
      hero={{ page: "signIn" }}
      returnTo={redirect}
      preview={switcher}
    >
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        <FormField
          id="email"
          label={messages.email}
          type="email"
          // `webauthn` offers the learner's passkeys right in this field (#107).
          autoComplete="email webauthn"
          value={state.fields.email}
          onChange={(value) => {
            dispatch({ type: "FIELD_CHANGED", field: "email", value })
          }}
          errors={fieldErrors.email}
          disabled={busy}
        />
        <FormField
          id="password"
          label={messages.password}
          type="password"
          autoComplete="current-password"
          value={state.fields.password}
          onChange={(value) => {
            dispatch({ type: "FIELD_CHANGED", field: "password", value })
          }}
          errors={fieldErrors.password}
          disabled={busy}
        />
        <Link
          to="/forgot-password"
          search={{ redirect }}
          className={`${authLinkClass} -mt-2 self-end text-base`}
        >
          {messages.forgotPassword}
        </Link>

        <FormRefusal state={state} />

        {/* The page's one main action: amber, at the main button's size. */}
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

      {seeded === undefined ? (
        <SignInMethods
          mode="signIn"
          paths={{
            callbackURL: redirect ?? HOME_PATH,
            errorCallbackURL: signInPath(redirect),
          }}
          onSignedIn={signedIn}
          googleError={error}
          disabled={busy}
        />
      ) : null}

      <p className="mt-6 text-center text-base text-muted-foreground">
        {messages.noAccount}{" "}
        {/* Every account starts from a course (#198). One picked already
            goes straight to sign-up; otherwise the catalog greets them. */}
        {courseIdOf(redirect) === null ? (
          <Link
            to="/courses"
            search={{ welcome: true }}
            className={authLinkClass}
          >
            {messages.createAccount}
          </Link>
        ) : (
          <Link to="/signup" search={{ redirect }} className={authLinkClass}>
            {messages.createAccount}
          </Link>
        )}
      </p>
    </AuthFrame>
  )
}
