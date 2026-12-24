import type { JSX, ReactNode } from "react"
import {
  createFileRoute,
  Link,
  redirect as routerRedirect,
  useNavigate,
} from "@tanstack/react-router"
import type { QueryClient } from "@tanstack/react-query"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { createFormReducer } from "@workspace/core/form/form-reducer"
import type { AuthRefusalCode } from "@workspace/schemas/auth/refusal"
import {
  PASSWORD_MIN_LENGTH,
  signUpSchema,
  TERMS_VERSION,
} from "@workspace/schemas/auth/sign-up"
import { Button } from "@workspace/ui/components/button"
import { ApiError } from "@/lib/api"
import { track } from "@/lib/analytics"
import { signUp, type AuthResult } from "@/lib/auth"
import { confirmedPath, rememberAddress } from "@/lib/confirm-email"
import { saveFirstAnswers, signUpFollowsFirstWords } from "@/lib/first-answers"
import { addFirstCourse } from "@/lib/first-course"
import { useFormatters } from "@/lib/formatters"
import { forgetInvite, keepInvite, keptInvite } from "@/lib/invite"
import {
  catalogCourseQuery,
  sessionQuery,
  signInMethodsQuery,
} from "@/lib/queries"
import {
  courseIdOf,
  HOME_PATH,
  redirectViewer,
  safeReturnPath,
  startSession,
} from "@/lib/session"
import { AuthFrame, authLinkClass } from "./-components/AuthFrame"
import { AuthPreviewSwitcher } from "./-components/AuthPreviewSwitcher"
import { ConsentField } from "./-components/ConsentField"
import { SignInMethods } from "./-components/SignInMethods"
import {
  neverAnswers,
  previewState,
  signUpPreviewNames,
  signUpPreviews,
  type SignUpPreviewName,
} from "./-components/auth-previews"
import { FormField } from "@/components/form-field"
import { FormRefusal } from "@/components/form-refusal"
import { isPreviewName } from "@/lib/preview-name"
import { useAuthForm, validateWith } from "@/lib/use-auth-form"
import { BRAND } from "@workspace/schemas/brand"
import { pageHead } from "@/lib/seo"

type AuthSearch = {
  /** Where to go once signed in: a path on this site, checked by `safeReturnPath`. */
  redirect?: string | undefined
  /** The code from an invite link, which fills the field (#191). */
  invite?: string | undefined
  /** A development-only snapshot of the form (`auth-previews.ts`). */
  preview?: SignUpPreviewName | undefined
  /** Why Google sign-up failed, from Google's way back (#107). */
  error?: string | undefined
}

/** This page again, keeping the course: where a failed Google sign-up lands. */
function signUpPath(redirect: string | undefined): string {
  return redirect === undefined
    ? "/signup"
    : `/signup?${new URLSearchParams({ redirect }).toString()}`
}

export const Route = createFileRoute("/_auth/signup")({
  head: () => pageHead("/signup"),
  validateSearch: (search: Record<string, unknown>): AuthSearch => ({
    redirect: safeReturnPath(search.redirect),
    invite:
      typeof search.invite === "string" && search.invite.trim() !== ""
        ? search.invite
        : undefined,
    preview:
      import.meta.env.PREVIEWS &&
      isPreviewName(signUpPreviewNames, search.preview)
        ? search.preview
        : undefined,
    error: typeof search.error === "string" ? search.error : undefined,
  }),
  // A preview opens even when signed in, so it can be checked any time.
  beforeLoad: async (args) => {
    // Kept for the tab, so it survives the trip through the catalog.
    keepInvite(args.search.invite)
    if (import.meta.env.PREVIEWS && args.search.preview !== undefined) return
    await redirectViewer(args, args.search.redirect)
    await requireCourse(args.context.queryClient, args.search.redirect)
  },
  loaderDeps: ({ search }) => ({ preview: search.preview }),
  // A preview never asks the API anything, so it skips this too.
  loader: ({ context, deps }) =>
    deps.preview === undefined
      ? context.queryClient.prefetchQuery(signInMethodsQuery)
      : undefined,
  component: SignUp,
})

/**
 * Every account starts from a course (#198): sign-up opens only when its
 * return path studies a published one. Otherwise, the catalog's welcome.
 */
async function requireCourse(
  queryClient: QueryClient,
  returnTo: string | undefined
): Promise<void> {
  const toWelcome = routerRedirect({
    to: "/courses",
    search: { welcome: true },
    replace: true,
  })
  const courseId = courseIdOf(returnTo)
  if (courseId === null) throw toWelcome
  try {
    await queryClient.ensureQueryData(catalogCourseQuery(courseId))
  } catch (error) {
    // No such course, or a draft. Anything else opens the form, which says so.
    if (error instanceof ApiError && error.code === "NOT_FOUND") throw toWelcome
  }
}

const messages = {
  title: "Create your account",
  name: "Display name",
  nameHint: "Shown next to the memory tips you share.",
  email: "Email address",
  password: "Password",
  passwordHint: `Use ${String(PASSWORD_MIN_LENGTH)} or more characters. Include a capital letter, a lowercase letter and a symbol.`,
  inviteCode: "Invite code",
  inviteCodeHint: `${BRAND.name} is invite-only during the beta. Your code is in your invitation.`,
  submit: "Create account",
  submitting: "Creating your account…",
  haveAccount: "Already have an account?",
  signIn: "Sign in",
  acceptTerms:
    "I am 13 or older, and I accept the <terms>Terms of Service</terms>.",
  privacy:
    "Read how we use your data in our <privacy>Privacy Policy</privacy>.",
} as const

type Field =
  "inviteCode" | "name" | "email" | "password" | "acceptedTermsVersion"

const inlineLinkClass =
  "font-semibold text-foreground underline underline-offset-4"

const reducer = createFormReducer<Field>(validateWith(signUpSchema))
// The box holds the Terms' version once ticked, so the form stays all strings.
const emptyForm = {
  inviteCode: "",
  name: "",
  email: "",
  password: "",
  acceptedTermsVersion: "",
}

/**
 * Signs up, and forgets a kept invite code the API refused, so it is not
 * offered again. Keeps the address and the code for /check-inbox (#175, #363).
 */
async function signUpOnce(
  fields: Parameters<typeof signUp>[0],
  returnTo: string | undefined
): Promise<AuthResult> {
  const result = await signUp(fields, confirmedPath(returnTo))
  if (result.ok) {
    rememberAddress(fields.email)
    keepInvite(fields.inviteCode)
  }
  if (
    !result.ok &&
    result.code === ("INVITE_INVALID" satisfies AuthRefusalCode)
  )
    forgetInvite()
  return result
}

const richTags = {
  terms: (chunk: string): ReactNode => (
    <Link to="/terms" target="_blank" className={inlineLinkClass}>
      {chunk}
    </Link>
  ),
  privacy: (chunk: string): ReactNode => (
    <Link to="/privacy" target="_blank" className={inlineLinkClass}>
      {chunk}
    </Link>
  ),
}

function SignUp(): JSX.Element {
  const { preview } = Route.useSearch()
  if (import.meta.env.PREVIEWS && preview !== undefined) {
    return (
      <SignUpForm
        key={preview}
        preview={preview}
        switcher={
          <AuthPreviewSwitcher
            previews={signUpPreviews}
            names={signUpPreviewNames}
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
  return <SignUpForm />
}

function SignUpForm({
  preview,
  switcher,
}: {
  preview?: SignUpPreviewName
  /** The `?preview=` switcher, over the form. Development only. */
  switcher?: ReactNode
}): JSX.Element {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { rich } = useFormatters()
  const { redirect, invite, error } = Route.useSearch()
  // The course sign-up leads to (#198), cached by the guard in `beforeLoad`.
  const courseId = courseIdOf(redirect)
  const { data: course } = useQuery({
    ...catalogCourseQuery(courseId ?? ""),
    enabled: courseId !== null,
  })
  const seeded =
    import.meta.env.PREVIEWS && preview !== undefined
      ? signUpPreviews[preview]
      : undefined
  const { state, dispatch, submit, busy, fieldErrors } = useAuthForm(
    reducer,
    { ...emptyForm, inviteCode: invite ?? keptInvite() },
    seeded === undefined
      ? (fields) => signUpOnce(fields, redirect)
      : neverAnswers,
    async () => {
      await startSession(queryClient)
      // No session where account emails are on: the emailed link opens one, and
      // /email-confirmed counts the sign-up, as only a confirmed one is real (#175).
      const viewer = queryClient.getQueryData(sessionQuery.queryKey) ?? null
      if (viewer === null) {
        await navigate({
          to: "/check-inbox",
          search: { redirect },
          replace: true,
        })
        return
      }
      track({
        name: "signup_completed",
        properties: {
          course_id: courseId ?? "",
          // Read before the answers are saved, which clears them (#388).
          after_first_words: signUpFollowsFirstWords(courseId),
        },
      })
      // The first words they studied as a visitor, saved before the session opens: it teaches the next ones (#387).
      // First, so the answers are the account's before anything can interrupt.
      await saveFirstAnswers(queryClient, viewer.id, courseId)
      // On the dashboard now, so a tab closed before any answer still finds it (#198).
      if (courseId !== null) await addFirstCourse(queryClient, courseId)
      await navigate({ href: redirect ?? HOME_PATH, replace: true })
    },
    seeded === undefined ? undefined : previewState(reducer, emptyForm, seeded)
  )

  return (
    <AuthFrame
      title={messages.title}
      hero={{ page: "signUp", course }}
      returnTo={redirect}
      preview={switcher}
    >
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        <FormField
          id="inviteCode"
          label={messages.inviteCode}
          type="text"
          autoComplete="off"
          spellCheck={false}
          value={state.fields.inviteCode}
          onChange={(value) => {
            dispatch({ type: "FIELD_CHANGED", field: "inviteCode", value })
          }}
          hint={messages.inviteCodeHint}
          errors={fieldErrors.inviteCode}
          disabled={busy}
        />
        <FormField
          id="name"
          label={messages.name}
          type="text"
          // Shown in public, so browsers offer a nickname, not a full legal name.
          autoComplete="nickname"
          value={state.fields.name}
          onChange={(value) => {
            dispatch({ type: "FIELD_CHANGED", field: "name", value })
          }}
          hint={messages.nameHint}
          errors={fieldErrors.name}
          disabled={busy}
        />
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
        <FormField
          id="password"
          label={messages.password}
          type="password"
          autoComplete="new-password"
          value={state.fields.password}
          onChange={(value) => {
            dispatch({ type: "FIELD_CHANGED", field: "password", value })
          }}
          hint={messages.passwordHint}
          errors={fieldErrors.password}
          disabled={busy}
        />
        <ConsentField
          id="acceptedTermsVersion"
          checked={state.fields.acceptedTermsVersion === TERMS_VERSION}
          onChange={(checked) => {
            dispatch({
              type: "FIELD_CHANGED",
              field: "acceptedTermsVersion",
              value: checked ? TERMS_VERSION : "",
            })
          }}
          errors={fieldErrors.acceptedTermsVersion}
          disabled={busy}
        >
          {rich(messages.acceptTerms, richTags)}
        </ConsentField>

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
          mode="signUp"
          paths={{
            // A Google account that already has one just signs in.
            callbackURL: redirect ?? HOME_PATH,
            newUserCallbackURL: confirmedPath(redirect),
            errorCallbackURL: signUpPath(redirect),
          }}
          signUpFields={() => {
            const { inviteCode, acceptedTermsVersion } = state.fields
            if (inviteCode.trim() === "") return { missing: "INVITE_REQUIRED" }
            if (acceptedTermsVersion !== TERMS_VERSION) {
              return { missing: "TERMS_NOT_ACCEPTED" }
            }
            // Back from Google with a refusal, the field fills in again.
            keepInvite(inviteCode)
            return { inviteCode, acceptedTermsVersion }
          }}
          googleError={error}
          disabled={busy}
        />
      ) : null}

      {/* Links inside a sentence stay inline: only the page switch is a target. */}
      <p className="mt-5 text-center text-base text-muted-foreground">
        {rich(messages.privacy, richTags)}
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
