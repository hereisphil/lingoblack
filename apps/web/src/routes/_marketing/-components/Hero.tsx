import { useId, useRef, type JSX } from "react"
import { Link } from "@tanstack/react-router"
import { ArrowRight } from "lucide-react"
import { buttonVariants } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"
import { BrandMark } from "@/components/brand-mark"
import { useReportHeroCta, useReportHeroLogo } from "@/components/hero-in-view"
import { marketingSections } from "@/components/marketing-sections"
import { useOptionalViewer } from "@/components/session-provider"
import { scrollToOpenSection } from "@/components/site-nav"
import { track } from "@/lib/analytics"
import { WordDemo } from "./WordDemo"

const messages = {
  status: "Invite-only beta · Spanish and French",
  lede: "Mnemonic stories make new words stick. Spaced repetition brings each word back before you would forget it.",
  browse: "Pick your first course",
  browseHint: "See every course first. No account needed.",
  dashboard: "Go to your dashboard",
  howItWorks: "See how it works",
} as const

export function Hero(): JSX.Element {
  const hintId = useId()
  const ctaRef = useRef<HTMLAnchorElement>(null)
  const logoRef = useRef<HTMLSpanElement>(null)
  // A returning learner gets a way back to their courses (#238).
  const viewer = useOptionalViewer()
  const loading = viewer === undefined
  const signedIn = Boolean(viewer)
  // The header hides its own amber button while this one is on screen.
  useReportHeroCta(ctaRef)
  // And the phone header hides its brand mark while this one shows (#251).
  useReportHeroLogo(logoRef)
  // The headline paints at once: it is the page's largest paint, and fading it in would make that later.
  const enter =
    "motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-3 motion-safe:duration-500 motion-safe:fill-mode-both"
  return (
    <section className="px-3 pt-2 pb-8 sm:px-4 lg:px-6">
      <div className="mx-auto grid max-w-6xl gap-12 rounded-2xl border border-hero-border bg-hero px-5 pt-8 pb-5 text-hero-foreground shadow-(--hero-shadow) [--ring:var(--hero-ring)] sm:px-8 sm:pb-8 lg:min-h-[calc(100svh-var(--marketing-header-clearance)-2.5rem)] lg:grid-cols-[minmax(0,1fr)_28rem] lg:items-center lg:gap-14 lg:py-12 lg:ps-14 lg:pe-12">
        <div className="flex flex-col items-start text-start">
          <p
            className={cn(
              "mb-7 inline-flex items-center gap-2 rounded-2xl bg-hero-chip px-3.5 py-1.5 text-sm font-semibold",
              enter
            )}
          >
            <span aria-hidden="true" className="size-2 rounded-full bg-cta" />
            {messages.status}
          </p>
          <span ref={logoRef} className="inline-flex">
            <BrandMark size="hero" surface="hero" />
          </span>

          <h1 className="mt-8 text-[2.75rem] leading-[1.08] font-semibold tracking-tight text-balance text-hero-foreground sm:text-[3.25rem] xl:text-[3.5rem]">
            Stop Brute-Forcing Your{" "}
            <span className="text-cta">Vocabulary.</span>
          </h1>

          <p
            className={cn(
              "mt-6 max-w-xl text-xl leading-relaxed text-pretty text-hero-muted-foreground motion-safe:delay-75",
              enter
            )}
          >
            {messages.lede}
          </p>

          {/* One main action (#198): the catalog, where every sign-up starts.
              A signed-in learner's is their dashboard instead (#238). */}
          <div
            className={cn(
              "mt-10 flex w-full flex-col items-start gap-3 motion-safe:delay-150",
              enter
            )}
          >
            {/* One node for both versions, so the header keeps watching it. While
                the session loads it holds its place unseen, so nothing jumps. */}
            <Link
              ref={ctaRef}
              to={signedIn ? "/dashboard" : "/courses"}
              aria-describedby={signedIn || loading ? undefined : hintId}
              onClick={() => {
                // A sign-up step; the way back to the dashboard isn't one.
                if (signedIn) return
                track({ name: "cta_clicked", properties: { location: "hero" } })
              }}
              className={cn(
                buttonVariants({ variant: "cta", size: "touch-xl" }),
                "w-full px-8 sm:w-auto sm:min-w-72",
                loading && "invisible"
              )}
            >
              {signedIn ? messages.dashboard : messages.browse}
              <ArrowRight aria-hidden="true" className="rtl:rotate-180" />
            </Link>
            {/* Only a visitor reads the hint. The line keeps its height for
                everyone else, so the links below never jump. */}
            <p
              id={hintId}
              className={cn(
                "text-base text-balance text-hero-muted-foreground",
                (signedIn || loading) && "invisible"
              )}
            >
              {messages.browseHint}
            </p>
            <Link
              to="/"
              hash={marketingSections.whyMnemonics}
              onClick={scrollToOpenSection}
              className={cn(
                buttonVariants({ variant: "link", size: "touch" }),
                "px-0 font-semibold text-hero-foreground underline"
              )}
            >
              {messages.howItWorks}
            </Link>
          </div>
        </div>

        <WordDemo className={cn("motion-safe:delay-200", enter)} />
      </div>
    </section>
  )
}
