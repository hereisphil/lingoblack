import type { JSX } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Check } from "lucide-react"
import type { PasskeySummary } from "@workspace/schemas/auth/sign-in"
import { Button } from "@workspace/ui/components/button"
import { Heading } from "@workspace/ui/components/heading"
import { Text } from "@workspace/ui/components/text"
import { useViewer } from "@/components/session-provider"
import {
  addPasskey,
  connectGoogle,
  deletePasskey,
  signOutOtherDevices,
  type AuthResult,
} from "@/lib/auth"
import { refusalMessage } from "@/lib/auth-messages"
import { useFormatters } from "@/lib/formatters"
import {
  passkeysQuery,
  signInAccountsQuery,
  signInMethodsQuery,
} from "@/lib/queries"
import { sendAsLearner } from "@/lib/session"

const messages = {
  passkeys: {
    heading: "Passkeys",
    intro: "Sign in with your fingerprint, face or screen lock instead.",
    none: "You have no passkeys yet.",
    unnamed: "Passkey",
    // `{date}` is the day it was added, in the learner's format.
    added: "Added {date}",
    add: "Add a passkey",
    adding: "Waiting for your device…",
    addedNotice: "Passkey added. Use it next time you sign in.",
    remove: "Remove",
    // `{name}` tells two passkeys apart for a screen reader.
    removeLabel: "Remove {name}, added {date}",
    removing: "Removing…",
    loadError: "We couldn't load your passkeys. Reload the page to try again.",
    unsupported: "This browser can't use passkeys.",
  },
  google: {
    heading: "Google",
    connected: "Connected. You can sign in with Google.",
    // `{email}` is the learner's email here: Google's must match it.
    intro: "Sign in with your Google account too. It must use {email}.",
    connect: "Connect Google",
    connecting: "Opening Google…",
  },
  devices: {
    heading: "Other devices",
    intro:
      "Left your account open somewhere? Sign out everywhere except here. A passkey keeps working until you remove it.",
    signOut: "Sign out everywhere else",
    signingOut: "Signing out…",
    signedOut: "Your other devices are signed out.",
  },
} as const

/**
 * An auth call as a mutation, so a refusal lands in `error`. It shows at
 * once: a retry never passes, and would open a passkey prompt again (#402).
 */
function authMutation(call: () => Promise<AuthResult>): {
  mutationFn: () => Promise<void>
  retry: false
} {
  return {
    mutationFn: async () => {
      const result = await call()
      if (!result.ok) throw new Error(result.code)
    },
    retry: false,
  }
}

/**
 * Sends an account change only while the browser is still signed in as the
 * learner this page shows, never for someone who signed in from another tab (#396).
 */
function useSendAsViewer(): (
  send: () => Promise<AuthResult>
) => Promise<AuthResult> {
  const viewer = useViewer()
  const queryClient = useQueryClient()
  return (send) => sendAsLearner(queryClient, viewer.id, send)
}

function codeOf(error: Error | null): string {
  return error?.message ?? "UNKNOWN"
}

/** The learner's passkeys: add one, or remove one (#107). */
export function PasskeySection({
  className,
}: {
  className: string
}): JSX.Element {
  const queryClient = useQueryClient()
  const supported =
    typeof window !== "undefined" && "PublicKeyCredential" in window
  const list = useQuery({ ...passkeysQuery, enabled: supported })
  const asViewer = useSendAsViewer()
  const add = useMutation({
    ...authMutation(() => asViewer(addPasskey)),
    onSuccess: () => queryClient.invalidateQueries(passkeysQuery),
  })

  return (
    <section aria-labelledby="passkeys-heading" className={className}>
      <Heading id="passkeys-heading" level={2} size="3">
        {messages.passkeys.heading}
      </Heading>
      <Text variant="muted" className="mt-1">
        {supported ? messages.passkeys.intro : messages.passkeys.unsupported}
      </Text>
      {supported ? (
        <>
          <PasskeyList
            passkeys={list.data}
            failed={list.isError}
            onRemoved={() => {
              add.reset()
            }}
          />
          <Button
            type="button"
            size="touch"
            className="mt-4 self-start"
            disabled={add.isPending}
            onClick={() => {
              add.mutate()
            }}
          >
            {add.isPending ? messages.passkeys.adding : messages.passkeys.add}
          </Button>
          <p role="status" className="mt-3 text-base empty:hidden">
            {add.isSuccess ? messages.passkeys.addedNotice : ""}
          </p>
          {add.isError ? (
            <p role="alert" className="mt-3 text-base text-destructive">
              {refusalMessage(codeOf(add.error))}
            </p>
          ) : null}
        </>
      ) : null}
    </section>
  )
}

function PasskeyList({
  passkeys,
  failed,
  onRemoved,
}: {
  passkeys: readonly PasskeySummary[] | undefined
  failed: boolean
  onRemoved: () => void
}): JSX.Element | null {
  if (failed) {
    return (
      <p role="alert" className="mt-4 text-base text-destructive">
        {messages.passkeys.loadError}
      </p>
    )
  }
  if (passkeys === undefined) return null
  if (passkeys.length === 0) {
    return <p className="mt-4 text-base">{messages.passkeys.none}</p>
  }
  return (
    <ul className="mt-4 flex flex-col divide-y border-y">
      {passkeys.map((passkey) => (
        <PasskeyRow key={passkey.id} passkey={passkey} onRemoved={onRemoved} />
      ))}
    </ul>
  )
}

function PasskeyRow({
  passkey,
  onRemoved,
}: {
  passkey: PasskeySummary
  onRemoved: () => void
}): JSX.Element {
  const queryClient = useQueryClient()
  const { day, format } = useFormatters()
  const asViewer = useSendAsViewer()
  const remove = useMutation({
    ...authMutation(() => asViewer(() => deletePasskey(passkey.id))),
    onSuccess: async () => {
      onRemoved()
      await queryClient.invalidateQueries(passkeysQuery)
    },
  })
  const name = passkey.name ?? messages.passkeys.unnamed
  const date = day(new Date(passkey.createdAt))

  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
      <div className="min-w-0">
        <p className="text-base font-semibold break-words">{name}</p>
        <p className="text-base text-muted-foreground">
          {format(messages.passkeys.added, { date })}
        </p>
        {remove.isError ? (
          <p role="alert" className="text-base text-destructive">
            {refusalMessage(codeOf(remove.error))}
          </p>
        ) : null}
      </div>
      <Button
        type="button"
        variant="outline"
        size="touch"
        disabled={remove.isPending}
        aria-label={format(messages.passkeys.removeLabel, { name, date })}
        onClick={() => {
          remove.mutate()
        }}
      >
        {remove.isPending
          ? messages.passkeys.removing
          : messages.passkeys.remove}
      </Button>
    </li>
  )
}

/**
 * Google, where the API has its keys (#107): connected, or a button to
 * connect it. `googleError` is the `?error=` Google's way back added.
 */
export function GoogleSection({
  className,
  googleError,
}: {
  className: string
  googleError: string | undefined
}): JSX.Element | null {
  const viewer = useViewer()
  const { format } = useFormatters()
  const { data: methods } = useQuery(signInMethodsQuery)
  const google = methods?.google === true
  const { data: providers } = useQuery({
    ...signInAccountsQuery,
    enabled: google,
  })
  const asViewer = useSendAsViewer()
  const connect = useMutation(
    authMutation(() =>
      asViewer(() =>
        connectGoogle({ callbackURL: "/profile", errorCallbackURL: "/profile" })
      )
    )
  )

  if (!google || providers === undefined) return null
  const connected = providers.has("google")
  const error = connect.isError ? codeOf(connect.error) : googleError

  return (
    <section aria-labelledby="google-heading" className={className}>
      <Heading id="google-heading" level={2} size="3">
        {messages.google.heading}
      </Heading>
      {connected ? (
        <p className="mt-1 flex items-center gap-2 text-base">
          <Check aria-hidden="true" className="size-5 shrink-0" />
          {messages.google.connected}
        </p>
      ) : (
        <>
          <Text variant="muted" className="mt-1">
            {format(messages.google.intro, { email: viewer.email })}
          </Text>
          <Button
            type="button"
            size="touch"
            className="mt-4 self-start"
            // Stays off once Google agreed: the page is leaving for it.
            disabled={connect.isPending || connect.isSuccess}
            onClick={() => {
              connect.mutate()
            }}
          >
            {connect.isPending || connect.isSuccess
              ? messages.google.connecting
              : messages.google.connect}
          </Button>
          {error === undefined ? null : (
            <p role="alert" className="mt-3 text-base text-destructive">
              {refusalMessage(error)}
            </p>
          )}
        </>
      )}
    </section>
  )
}

/** Signs out every other device. The only way to, for a learner with no password. */
export function DevicesSection({
  className,
}: {
  className: string
}): JSX.Element {
  const asViewer = useSendAsViewer()
  const signOut = useMutation(authMutation(() => asViewer(signOutOtherDevices)))

  return (
    <section aria-labelledby="devices-heading" className={className}>
      <Heading id="devices-heading" level={2} size="3">
        {messages.devices.heading}
      </Heading>
      <Text variant="muted" className="mt-1">
        {messages.devices.intro}
      </Text>
      <Button
        type="button"
        variant="outline"
        size="touch"
        className="mt-4 self-start"
        disabled={signOut.isPending}
        onClick={() => {
          signOut.mutate()
        }}
      >
        {signOut.isPending
          ? messages.devices.signingOut
          : messages.devices.signOut}
      </Button>
      <p role="status" className="mt-3 text-base empty:hidden">
        {signOut.isSuccess ? messages.devices.signedOut : ""}
      </p>
      {signOut.isError ? (
        <p role="alert" className="mt-3 text-base text-destructive">
          {refusalMessage(codeOf(signOut.error))}
        </p>
      ) : null}
    </section>
  )
}

/**
 * Whether the learner has a password to change. Unknown until Google is
 * known, and always true where Google is off.
 */
export function useHasPassword(): boolean | undefined {
  const { data: methods } = useQuery(signInMethodsQuery)
  const google = methods?.google
  const { data: providers } = useQuery({
    ...signInAccountsQuery,
    enabled: google === true,
  })
  if (google === undefined) return undefined
  if (!google) return true
  return providers === undefined ? undefined : providers.has("credential")
}
