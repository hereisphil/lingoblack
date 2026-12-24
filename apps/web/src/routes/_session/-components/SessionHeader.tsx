import { useEffect, type JSX } from "react"
import { Link, useNavigate } from "@tanstack/react-router"
import {
  Maximize,
  MessageSquare,
  Minimize,
  Pause,
  Play,
  Volume2,
  VolumeX,
  X,
} from "lucide-react"
import { Button, buttonVariants } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"
import {
  FeedbackDialog,
  type FeedbackAbout,
} from "@/components/feedback-dialog"
import { ThemeMenu } from "@/components/theme-control"
import { useFormatters } from "@/lib/formatters"
import { learnReturnPath } from "@/lib/session"
import { ShortcutHint } from "./ShortcutHint"
import { leaveFocusMode, type FocusMode } from "./use-focus-mode"
import { useShortcutKeys } from "./use-shortcut-keys"

const messages = {
  exit: "Exit",
  feedback: "Feedback",
  // A visitor's quiet way to the sign-up form (#386). The summary asks out loud.
  createAccount: "Create an account",
  // A toggle: its pressed state says on or off, so the name stays the same.
  sound: "Sound",
  focus: "Focus",
  leaveFocus: "Leave focus",
  pause: "Pause",
  resume: "Resume",
  exitKey: "Esc",
  focusKey: "F",
  pauseKey: "P",
  progressLabel: "Session progress",
  progressValue: {
    one: "{completed} of {count} word done",
    other: "{completed} of {count} words done",
  },
  remaining: {
    one: "{count} word left",
    other: "{count} words left",
  },
} as const

type SessionHeaderProps = {
  title: string
  /** Cards in the session queue when it started. */
  total: number
  /** Cards finished so far. */
  completed: number
  account: SessionAccount
  sound: SessionSound
  focus: FocusMode
  pause: SessionPause
}

/**
 * Who studies. A learner sends feedback about the course and the word on screen (#243), and exits to the dashboard.
 * A visitor on the first words (#386) exits to the course's page, and a quiet link to sign-up stands where Feedback does.
 */
type SessionAccount =
  | { visitor: false; feedbackAbout: FeedbackAbout }
  | { visitor: true; courseId: string }

/** Where Exit and Esc lead. Spread it into a `<Link>` or `navigate`. */
type ExitLink =
  | { to: "/dashboard" }
  | { to: "/courses/$courseId"; params: { courseId: string } }

function exitLink(visitorCourseId: string | null): ExitLink {
  return visitorCourseId === null
    ? { to: "/dashboard" }
    : { to: "/courses/$courseId", params: { courseId: visitorCourseId } }
}

/** Pausing hides the card and stops the clock until the learner resumes (#134). */
export type SessionPause = {
  /** Only with a card on screen: not on the summary, an empty session or the daily limit. */
  available: boolean
  on: boolean
  toggle: () => void
}

/** Whether words play on their own this session (#269). It starts from the learner's setting (#249) and never saves. */
type SessionSound = {
  /** Not where the browser can't speak, or with nothing to study. */
  available: boolean
  on: boolean
  toggle: () => void
}

/** An Esc this soon after the browser ends full screen on its own is the key that ended it. */
const ESC_AFTER_FULL_SCREEN_MS = 500

function useExitOnEscape(visitorCourseId: string | null): void {
  const navigate = useNavigate()

  useEffect(() => {
    // Full screen as of the last fullscreenchange, which can arrive after the key that ended it.
    let fullScreen = document.fullscreenElement !== null
    let leftFullScreenAt = -Infinity
    let leavingOnEscape = false
    function onFullScreenChange(event: Event): void {
      fullScreen = document.fullscreenElement !== null
      if (fullScreen) return
      if (!leavingOnEscape) leftFullScreenAt = event.timeStamp
      leavingOnEscape = false
    }
    function onKeyDown(event: KeyboardEvent): void {
      // Open menus and IME composition handle Escape themselves.
      if (
        event.key !== "Escape" ||
        event.defaultPrevented ||
        event.isComposing
      ) {
        return
      }
      // In focus mode the first Esc leaves it, and a second exits the session (#290).
      if (document.fullscreenElement !== null) {
        leavingOnEscape = true
        leaveFocusMode()
        return
      }
      // Some browsers end full screen on Esc themselves and still send the key, before or just after fullscreenchange.
      if (fullScreen) {
        leavingOnEscape = true
        return
      }
      if (event.timeStamp - leftFullScreenAt < ESC_AFTER_FULL_SCREEN_MS) return
      void navigate(exitLink(visitorCourseId))
    }

    document.addEventListener("fullscreenchange", onFullScreenChange)
    window.addEventListener("keydown", onKeyDown)
    return () => {
      document.removeEventListener("fullscreenchange", onFullScreenChange)
      window.removeEventListener("keydown", onKeyDown)
    }
  }, [navigate, visitorCourseId])
}

export function SessionHeader({
  title,
  total,
  completed,
  account,
  sound,
  focus,
  pause,
}: SessionHeaderProps): JSX.Element {
  const { plural } = useFormatters()
  const visitorCourseId = account.visitor ? account.courseId : null
  useExitOnEscape(visitorCourseId)
  useShortcutKeys({
    ...(focus.available ? { f: focus.toggle, F: focus.toggle } : {}),
    ...(pause.available ? { p: pause.toggle, P: pause.toggle } : {}),
  })

  const remaining = Math.max(0, total - completed)
  const percent = total > 0 ? (completed / total) * 100 : 0

  return (
    // The root's scroll padding keeps focused and scrolled-to content out from under this header (WCAG 2.4.11).
    <header className="sticky top-0 z-10 border-b border-border bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/80 [:root:has(&)]:scroll-pt-32 lg:[:root:has(&)]:scroll-pt-24 sideways:[:root:has(&)]:scroll-pt-24">
      {/*
        Two rows below lg, so the title isn't squeezed. One row from lg, and on a phone held sideways, where controls are icons.
        Why: docs/product-ux.md, "Keyboard shortcuts on screen". From lg the middle column is the card's width, so they line up.
      */}
      <div className="grid grid-cols-[auto_auto] items-center justify-between gap-x-3 gap-y-2 px-4 py-3 sm:gap-x-4 sm:px-6 lg:grid-cols-[1fr_minmax(0,36rem)_1fr] lg:justify-normal lg:gap-6 sideways:grid-cols-[auto_minmax(0,1fr)_auto] sideways:justify-normal sideways:gap-4 sideways:px-4">
        <Link
          {...exitLink(visitorCourseId)}
          // In focus mode Esc leaves focus mode first.
          aria-keyshortcuts={focus.on ? undefined : "Escape"}
          className={cn(
            buttonVariants({ variant: "ghost", size: "touch" }),
            "col-start-1 row-start-1 shrink-0 justify-self-start px-3"
          )}
        >
          <X aria-hidden="true" className="size-5" />
          {/* Visually hidden on phones so the control is icon-only, but still names the link. */}
          <span className="sr-only sm:not-sr-only sideways:sr-only">
            {messages.exit}
          </span>
          {focus.on ? null : (
            <ShortcutHint shortcut={messages.exitKey} placement="header" />
          )}
        </Link>
        {/* Below 640 px Pause sits here, beside the progress: the top row has no room left at 320 px (#134). */}
        <div className="col-span-2 row-start-2 flex min-w-0 items-center gap-2 lg:col-span-1 lg:col-start-2 lg:row-start-1 sideways:col-span-1 sideways:col-start-2 sideways:row-start-1">
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div className="flex items-baseline justify-between gap-3">
              <h1 className="truncate font-heading text-base font-semibold">
                {title}
              </h1>
              <p className="shrink-0 text-sm text-muted-foreground tabular-nums sideways:shrink">
                {plural(remaining, messages.remaining)}
              </p>
            </div>
            {total > 0 ? (
              <div
                role="progressbar"
                aria-label={messages.progressLabel}
                aria-valuemin={0}
                aria-valuemax={total}
                aria-valuenow={completed}
                aria-valuetext={plural(total, messages.progressValue, {
                  completed,
                })}
                className="h-2 overflow-hidden rounded-full bg-muted"
              >
                <div
                  className="h-full rounded-full bg-primary transition-[width] duration-300 motion-reduce:transition-none"
                  style={{ width: `${percent}%` }}
                />
              </div>
            ) : null}
          </div>
          {pause.available ? (
            <PauseToggle pause={pause} className="sm:hidden" />
          ) : null}
        </div>
        <div className="col-start-2 row-start-1 flex shrink-0 items-center gap-1 justify-self-end lg:col-start-3 sideways:col-start-3">
          {pause.available ? (
            <PauseToggle pause={pause} className="max-sm:hidden" />
          ) : null}
          {sound.available ? <SoundToggle sound={sound} /> : null}
          {focus.available ? <FocusToggle focus={focus} /> : null}
          {/* Focus mode keeps only what studying needs: Feedback and Theme step aside. */}
          {focus.on ? null : (
            <>
              {account.visitor ? (
                // Sign-up returns to the course's learn session, as the course page's Start learning does (#174).
                <Link
                  to="/signup"
                  search={{ redirect: learnReturnPath(account.courseId) }}
                  className={cn(
                    buttonVariants({ variant: "ghost", size: "touch" }),
                    "max-w-32 px-2 py-1 text-start text-sm leading-tight font-semibold"
                  )}
                >
                  {messages.createAccount}
                </Link>
              ) : (
                <FeedbackDialog
                  about={account.feedbackAbout}
                  trigger={
                    <Button
                      variant="ghost"
                      size="touch"
                      className="max-w-32 gap-1.5 px-2 py-1 text-start text-sm leading-tight font-semibold"
                    />
                  }
                  triggerContent={
                    <>
                      <MessageSquare aria-hidden="true" />
                      {messages.feedback}
                    </>
                  }
                />
              )}
              {/* Same "Theme" menu as the app's phone header, so it reads the same everywhere. */}
              <ThemeMenu placement="topBar" />
            </>
          )}
        </div>
      </div>
    </header>
  )
}

/** Pauses the session, or resumes it. Kept in focus mode and on phones: a break is always one tap away. */
function PauseToggle({
  pause,
  className,
}: {
  pause: SessionPause
  /** Which of its two places shows it: beside the progress on a phone, with the other controls from 640 px. */
  className: string
}): JSX.Element {
  const Icon = pause.on ? Play : Pause
  return (
    <Button
      variant="ghost"
      size="touch"
      aria-keyshortcuts="P"
      onClick={pause.toggle}
      className={cn(
        "max-w-32 min-w-11 shrink-0 gap-1.5 px-3 py-1 text-start text-sm leading-tight font-semibold sm:px-2",
        className
      )}
    >
      <Icon aria-hidden="true" />
      {/* Icon only on phones, as Sound is. */}
      <span className="sr-only sm:not-sr-only sideways:sr-only">
        {pause.on ? messages.resume : messages.pause}
      </span>
      <ShortcutHint shortcut={messages.pauseKey} placement="header" />
    </Button>
  )
}

/** Mutes or restores words playing on their own. Speaker buttons play either way. */
function SoundToggle({ sound }: { sound: SessionSound }): JSX.Element {
  const Icon = sound.on ? Volume2 : VolumeX
  return (
    <Button
      variant="ghost"
      size="touch"
      aria-pressed={sound.on}
      onClick={sound.toggle}
      className="max-w-32 min-w-11 gap-1.5 px-3 py-1 text-start text-sm leading-tight font-semibold sm:px-2"
    >
      <Icon aria-hidden="true" />
      {/* Icon only on phones, as Exit is, so the top row still fits at 375 px. */}
      <span className="sr-only sm:not-sr-only sideways:sr-only">
        {messages.sound}
      </span>
    </Button>
  )
}

/** Puts the session in full screen, or takes it out. */
function FocusToggle({ focus }: { focus: FocusMode }): JSX.Element {
  const Icon = focus.on ? Minimize : Maximize
  return (
    <Button
      variant="ghost"
      size="touch"
      aria-keyshortcuts={focus.on ? "Escape F" : "F"}
      onClick={focus.toggle}
      className={cn(
        "max-w-32 min-w-11 gap-1.5 px-3 py-1 text-start text-sm leading-tight font-semibold sm:px-2",
        // Focus mode is for a desktop screen: a phone's top row has no room for it beside Feedback and Theme.
        // Leaving, the header has fewer controls, so the longer label fits beside its key.
        focus.on ? "md:max-w-44" : "max-sm:hidden"
      )}
    >
      <Icon aria-hidden="true" />
      {/* Icon only on phones, as Sound is. */}
      <span className="sr-only sm:not-sr-only sideways:sr-only">
        {focus.on ? messages.leaveFocus : messages.focus}
      </span>
      <ShortcutHint
        shortcut={focus.on ? messages.exitKey : messages.focusKey}
        placement="header"
      />
    </Button>
  )
}
