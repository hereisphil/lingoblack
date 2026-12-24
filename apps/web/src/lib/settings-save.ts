import {
  useMutation,
  useQueryClient,
  type QueryKey,
  type UseMutationResult,
} from "@tanstack/react-query"
import { refetchAfterSettings, sessionQuery } from "@/lib/queries"

/** Flat settings: each value a string, number, boolean, `null`, or a list of strings (#147). */
type Settings = Record<
  string,
  string | number | boolean | null | readonly string[]
>

/**
 * One change sent: what it saves, what was shown before, to undo a failure, and
 * who was signed in as it was chosen, which a sign-in in another tab can change (#396).
 */
type SentChange<T> = { next: T; previous: T; learnerId: string | undefined }

export type SettingsSave<T> = {
  /** For `SaveStatus`: this card's last save. */
  status: UseMutationResult<T, Error, SentChange<T>>
  /** Saves one setting over the latest of all of them, shown at once. A function gets that latest. */
  change: (patch: Partial<T> | ((latest: T) => Partial<T>)) => void
}

/**
 * Saves settings shown at once (#249, #315): every card on a page shares one queue, in the order chosen, and
 * each change starts from the latest shown, so quick changes on two cards never undo each other.
 */
export function useSettingsSave<T extends Settings>({
  queryKey,
  shown,
  save,
}: {
  queryKey: QueryKey
  /** What the card rendered: used only if the cache is empty. */
  shown: T
  save: (settings: T, learnerId: string | undefined) => Promise<T>
}): SettingsSave<T> {
  const queryClient = useQueryClient()
  const status = useMutation({
    mutationFn: ({ next, learnerId }: SentChange<T>) => save(next, learnerId),
    // One after another, in the order chosen, so the last choice is the one saved.
    scope: { id: JSON.stringify(queryKey) },
    // Shown at once, like feedback: a learner tries again with one tap.
    retry: false,
    onError: (_error, { next, previous }) => {
      // Only undo if nothing newer has been chosen since.
      if (sameSettings(queryClient.getQueryData<T>(queryKey), next)) {
        queryClient.setQueryData(queryKey, previous)
      }
    },
    // The cache already shows this, or something chosen since: never put an older answer back.
    onSuccess: () => refetchAfterSettings(queryClient),
  })
  return {
    status,
    change: (patch) => {
      const previous = queryClient.getQueryData<T>(queryKey) ?? shown
      const next = {
        ...previous,
        ...(typeof patch === "function" ? patch(previous) : patch),
      }
      queryClient.setQueryData(queryKey, next)
      const learnerId = queryClient.getQueryData(sessionQuery.queryKey)?.id
      status.mutate({ next, previous, learnerId })
    },
  }
}

function sameSettings<T extends Settings>(a: T | undefined, b: T): boolean {
  if (a === undefined) return false
  const keys = Object.keys(b)
  return (
    keys.length === Object.keys(a).length &&
    // A list is compared by what it holds.
    keys.every((key) => JSON.stringify(a[key]) === JSON.stringify(b[key]))
  )
}
