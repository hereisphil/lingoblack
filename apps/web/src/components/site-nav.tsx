/* eslint-disable react-refresh/only-export-components */
import type { JSX, MouseEvent, ReactNode } from "react"
import { Link } from "@tanstack/react-router"
import { marketingSections } from "@/components/marketing-sections"

const pages = {
  home: { to: "/" as const, label: "Home", scrollToTop: true },
  // The public course catalog (#174).
  courses: { to: "/courses" as const, label: "Courses", scrollToTop: true },
  whyMnemonics: {
    to: "/" as const,
    hash: marketingSections.whyMnemonics,
    label: "Why Mnemonics?",
  },
  features: {
    to: "/" as const,
    hash: marketingSections.features,
    label: "Features",
  },
  about: { to: "/about" as const, label: "About", scrollToTop: true },
  contact: { to: "/contact" as const, label: "Contact", scrollToTop: true },
  blog: { to: "/blog" as const, label: "Blog", scrollToTop: true },
  pricing: { to: "/pricing" as const, label: "Pricing" },
  terms: { to: "/terms" as const, label: "Terms of Service" },
  privacy: { to: "/privacy" as const, label: "Privacy Policy" },
  conduct: { to: "/code-of-conduct" as const, label: "Code of Conduct" },
}

type PageId = keyof typeof pages

export const headerNav = [
  "home",
  "courses",
  "whyMnemonics",
  "features",
  "about",
  "contact",
  "blog",
] as const satisfies readonly PageId[]

export const footerNav = [
  "home",
  "courses",
  "features",
  "about",
  "contact",
  "blog",
  "whyMnemonics",
  "pricing",
  "terms",
  "privacy",
  "conduct",
] as const satisfies readonly PageId[]

/**
 * Scrolls to the top. A link to the page already open also stays put: the
 * router's scroll restoration undid the glide on iOS Safari (#251).
 */
export function scrollWindowToTop(event?: MouseEvent<HTMLAnchorElement>): void {
  if (event && isPlainClickToThisPage(event)) event.preventDefault()
  // No glide for learners who asked their device for less motion (#251).
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
  window.scrollTo({ top: 0, left: 0, behavior: reduce ? "auto" : "smooth" })
}

/**
 * Goes back to a section whose link is clicked again. The address already has
 * its hash, so to the router nothing changed and it wouldn't scroll.
 */
export function scrollToOpenSection(
  event: MouseEvent<HTMLAnchorElement>
): void {
  const { hash } = new URL(event.currentTarget.href)
  if (hash === "" || hash !== window.location.hash) return
  if (!isPlainClickToThisPage(event)) return
  const section = document.getElementById(hash.slice(1))
  if (section === null) return
  event.preventDefault()
  section.scrollIntoView()
}

function isPlainClickToThisPage(event: MouseEvent<HTMLAnchorElement>): boolean {
  const modified =
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  const target = new URL(event.currentTarget.href)
  return !modified && target.pathname === window.location.pathname
}

function scrollsToTop(page: (typeof pages)[PageId]): boolean {
  return "scrollToTop" in page && page.scrollToTop === true
}

export function MarketingLink({
  id,
  className,
  onClick,
}: {
  id: PageId
  className: string
  onClick?: () => void
}): JSX.Element {
  const page = pages[id]
  const handleClick = (event: MouseEvent<HTMLAnchorElement>): void => {
    if (scrollsToTop(page)) scrollWindowToTop(event)
    else scrollToOpenSection(event)
    onClick?.()
  }

  return (
    <MarketingRouteLink page={page} className={className} onClick={handleClick}>
      {page.label}
    </MarketingRouteLink>
  )
}

function MarketingRouteLink({
  page,
  className,
  onClick,
  children,
}: {
  page: (typeof pages)[PageId]
  className: string
  onClick?: (event: MouseEvent<HTMLAnchorElement>) => void
  children: ReactNode
}): JSX.Element {
  if (page.to === "/") {
    return (
      <Link
        to="/"
        hash={"hash" in page ? page.hash : undefined}
        className={className}
        onClick={onClick}
      >
        {children}
      </Link>
    )
  }

  return (
    <Link to={page.to} className={className} onClick={onClick}>
      {children}
    </Link>
  )
}
