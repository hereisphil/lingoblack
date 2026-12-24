import { useEffect, useReducer, useRef, type JSX } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { createFormReducer } from "@workspace/core/form/form-reducer"
import {
  savedNoticeReducer,
  startSavedNotice,
} from "@workspace/core/form/saved-notice-reducer"
import { changePasswordSchema } from "@workspace/schemas/auth/profile"
import { PASSWORD_MIN_LENGTH } from "@workspace/schemas/auth/sign-up"
import { Button } from "@workspace/ui/components/button"
import { Heading } from "@workspace/ui/components/heading"
import { Text } from "@workspace/ui/components/text"
import { FormField } from "@/components/form-field"
import { FormRefusal } from "@/components/form-refusal"
import { useViewer } from "@/components/session-provider"
import { changePassword } from "@/lib/auth"
import { passkeysQuery, refetchViewer } from "@/lib/queries"
import { sendAsLearner } from "@/lib/session"
import { useAuthForm, validateWith } from "@/lib/use-auth-form"

const messages = {
  heading: "Password",
  signsOut:
    "Changing it signs you out on your other devices and removes your passkeys.",
  current: "Current password",
  new: "New password",
  newHint: `Use ${String(PASSWORD_MIN_LENGTH)} or more characters. Include a capital letter, a lowercase letter and a symbol.`,
  submit: "Change password",
  submitting: "Changing your password…",
  changed:
    "Password changed. Your other devices are signed out, and any passkeys are removed.",
} as const

type Field = "currentPassword" | "newPassword"

const reducer = createFormReducer<Field>(validateWith(changePasswordSchema))
const emptyForm = { currentPassword: "", newPassword: "" }

/**
 * Changes the learner's password (#244). The API signs out every other device,
 * removes the passkeys and gives this one a new session, so both are read again.
 */
export function PasswordSection({
  className,
}: {
  className: string
}): JSX.Element {
  // Each change starts a fresh, empty form, so no password stays on screen.
  const [notice, dispatch] = useReducer(savedNoticeReducer, startSavedNotice)
  const changedRef = useRef<HTMLParagraphElement>(null)

  // The form under the focus was just replaced, so focus says it worked.
  useEffect(() => {
    if (notice.status === "saved") changedRef.current?.focus()
  }, [notice])

  return (
    <section aria-labelledby="password-heading" className={className}>
      <Heading id="password-heading" level={2} size="3">
        {messages.heading}
      </Heading>
      <Text variant="muted" className="mt-1">
        {messages.signsOut}
      </Text>
      <PasswordForm
        key={notice.form}
        onChanged={() => {
          dispatch({ type: "SAVED" })
        }}
        onEdited={() => {
          dispatch({ type: "EDITED" })
        }}
      />
      <p
        ref={changedRef}
        role="status"
        tabIndex={-1}
        className="mt-3 text-base outline-none empty:hidden"
      >
        {notice.status === "saved" ? messages.changed : ""}
      </p>
    </section>
  )
}

function PasswordForm({
  onChanged,
  onEdited,
}: {
  onChanged: () => void
  /** A change or a new try: the last "changed" is no longer news. */
  onEdited: () => void
}): JSX.Element {
  const viewer = useViewer()
  const queryClient = useQueryClient()
  const { state, dispatch, submit, busy, fieldErrors } = useAuthForm(
    reducer,
    emptyForm,
    (fields) =>
      sendAsLearner(queryClient, viewer.id, () => changePassword(fields)),
    async () => {
      await Promise.all([
        refetchViewer(queryClient),
        queryClient.invalidateQueries(passkeysQuery),
      ])
      onChanged()
    }
  )

  return (
    <form
      className="mt-4 flex flex-col gap-4"
      onSubmit={(event) => {
        onEdited()
        submit(event)
      }}
      noValidate
    >
      {/* Tells a password manager which account the new password is for. */}
      <input
        type="email"
        name="username"
        autoComplete="username"
        value={viewer.email}
        readOnly
        hidden
      />
      <FormField
        id="currentPassword"
        label={messages.current}
        type="password"
        autoComplete="current-password"
        value={state.fields.currentPassword}
        onChange={(value) => {
          onEdited()
          dispatch({ type: "FIELD_CHANGED", field: "currentPassword", value })
        }}
        errors={fieldErrors.currentPassword}
        disabled={busy}
      />
      <FormField
        id="newPassword"
        label={messages.new}
        type="password"
        autoComplete="new-password"
        value={state.fields.newPassword}
        onChange={(value) => {
          onEdited()
          dispatch({ type: "FIELD_CHANGED", field: "newPassword", value })
        }}
        hint={messages.newHint}
        errors={fieldErrors.newPassword}
        disabled={busy}
      />
      <FormRefusal state={state} />
      <Button type="submit" size="touch" className="self-start" disabled={busy}>
        {busy ? messages.submitting : messages.submit}
      </Button>
    </form>
  )
}
