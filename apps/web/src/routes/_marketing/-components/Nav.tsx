import type { JSX, TransitionEvent } from "react"
import { useEffect, useEffectEvent, useReducer, useRef } from "react"
import { Link, useRouterState } from "@tanstack/react-router"
import { LayoutDashboard, LogOut, UserIcon } from "lucide-react"
import { useQueryClient } from "@tanstack/react-query"
import {
  menuReducer,
  startMenu,
  type MenuEvent,
} from "@workspace/core/menu/menu-reducer"
import { Avatar, AvatarFallback } from "@workspace/ui/components/avatar"
import { Button, buttonVariants } from "@workspace/ui/components/button"
import { BrandMark } from "@/components/brand-mark"
import {
  useClosingCtaInView,
  useHeroCtaInView,
  useHeroLogoInView,
} from "@/components/hero-in-view"
import { MenuGlyph } from "@/components/menu-glyph"
import { PlanBadge } from "@/components/plan-badge"
import { ThemeMenu } from "@/components/theme-control"
import {
  headerNav,
  MarketingLink,
  scrollWindowToTop,
} from "@/components/site-nav"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import { cn } from "@workspace/ui/lib/utils"
import {
  useLikelySignedIn,
  useOptionalViewer,
} from "@/components/session-provider"
import { useWindowScrolled } from "@/components/use-window-scrolled"
import { track } from "@/lib/analytics"
import { signOut } from "@/lib/auth"
import { endSession } from "@/lib/session"
import type { Viewer } from "@/lib/queries"

const navItemClass =
  "inline-flex min-h-11 items-center rounded-md px-3 py-1.5 font-ui text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"

const mobileNavItemClass =
  "inline-flex min-h-11 items-center rounded-md px-3 py-2.5 font-ui text-base font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"

const NavLinks = ({
  className,
  onNavigate,
}: {
  className: string
  onNavigate?: () => void
}): JSX.Element[] => {
  return headerNav.map((id) => (
    <MarketingLink
      key={id}
      id={id}
      className={className}
      onClick={onNavigate}
    />
  ))
}

/** 44 px rows, so the menu meets the touch floor on a phone. */
const menuItemClass = "min-h-11 text-base"

function ViewerMenu({
  viewer,
  onNavigate,
}: {
  viewer: Viewer
  onNavigate?: () => void
}): JSX.Element {
  const queryClient = useQueryClient()
  // A public page needs no learner, so the visitor stays where they are (#292).
  const handleSignOut = async (): Promise<void> => {
    const result = await signOut()
    if (!result.ok) return
    onNavigate?.()
    endSession(queryClient)
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Account menu, ${viewer.displayName}`}
        render={
          <Button
            variant="ghost"
            className="size-11 rounded-full p-0 data-popup-open:bg-muted"
          />
        }
      >
        <Avatar>
          <AvatarFallback />
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex items-center justify-between gap-2 py-1.5">
            <span className="truncate text-sm font-medium text-foreground">
              {viewer.displayName}
            </span>
            <PlanBadge plan={viewer.plan} />
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem
            className={menuItemClass}
            render={<Link to="/dashboard" onClick={() => onNavigate?.()} />}
          >
            <LayoutDashboard aria-hidden="true" />
            Dashboard
          </DropdownMenuItem>
          <DropdownMenuItem
            className={menuItemClass}
            render={<Link to="/profile" onClick={() => onNavigate?.()} />}
          >
            <UserIcon aria-hidden="true" />
            View profile
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem
            className={menuItemClass}
            onClick={() => {
              void handleSignOut()
            }}
          >
            <LogOut aria-hidden="true" />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/**
 * The account menu, or Sign in. Its width is final from the first paint: until the session
 * answers, a learner's last visit holds the avatar's space (#330, docs/product-ux.md).
 */
function AccountSlot({
  viewer,
  onNavigate,
}: {
  viewer: Viewer | null | undefined
  onNavigate?: () => void
}): JSX.Element {
  const likelySignedIn = useLikelySignedIn()
  if (viewer !== null && viewer !== undefined) {
    return <ViewerMenu viewer={viewer} onNavigate={onNavigate} />
  }
  if (likelySignedIn) {
    return <span aria-hidden="true" className="size-11 shrink-0" />
  }
  return (
    <Link
      to="/signin"
      onClick={() => onNavigate?.()}
      className={cn(buttonVariants({ variant: "outline", size: "touch" }))}
    >
      Sign in
    </Link>
  )
}

const messages = {
  browseCourses: "Browse courses",
} as const

/** The amber way into the catalog, where every sign-up starts (#198). */
function CoursesCta({
  className,
  onNavigate,
}: {
  className?: string
  onNavigate?: () => void
}): JSX.Element {
  return (
    <Link
      to="/courses"
      onClick={() => {
        track({ name: "cta_clicked", properties: { location: "nav" } })
        onNavigate?.()
      }}
      className={cn(
        buttonVariants({ variant: "cta", size: "touch" }),
        className
      )}
    >
      {messages.browseCourses}
    </Link>
  )
}

export function Nav(): JSX.Element {
  const viewer = useOptionalViewer()
  const [menu, dispatch] = useReducer(menuReducer, startMenu)
  const mobileOpen = menu.status === "open"
  const headerRef = useRef<HTMLElement>(null)
  const panelRef = useRef<HTMLElement>(null)
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })
  const heroCtaInView = useHeroCtaInView()
  const closingCtaInView = useClosingCtaInView()
  const heroLogoInView = useHeroLogoInView()
  const scrolled = useWindowScrolled()
  // The hero shows the logo, so the phone bar waits until it scrolls away.
  // The open menu covers the hero, so it shows the mark there (#251).
  const hidePhoneMark = heroLogoInView && !mobileOpen
  // At the top the phone bar has Theme. Scrolled, the full mark takes its room.
  const phoneAtTop = mobileOpen || heroLogoInView || !scrolled
  // One amber button per screen: the catalog, the hero and the closing band have their own.
  const showCoursesCta = viewer === null && !pathname.startsWith("/courses")
  const showBarCta = showCoursesCta && !heroCtaInView && !closingCtaInView

  // The panel leaves when its fade ends (#123). With nothing to fade (reduced
  // motion, or the panel hidden from lg up) no transition ends, so it leaves now.
  const send = (event: MenuEvent): void => {
    dispatch(event)
    const panel = panelRef.current
    const fades =
      panel !== null &&
      panel.getClientRects().length > 0 &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (!fades) dispatch({ type: "FADED_OUT" })
  }
  const closeMenu = (): void => send({ type: "CLOSE" })

  const handlePanelTransitionEnd = (event: TransitionEvent): void => {
    // A link's hover color ends a transition too, and it bubbles up here.
    if (event.target !== event.currentTarget) return
    if (event.propertyName === "opacity") dispatch({ type: "FADED_OUT" })
  }

  const onEscape = useEffectEvent(closeMenu)

  useEffect(() => {
    if (!mobileOpen) return

    const handleKeyDown = (e: KeyboardEvent): void => {
      if (e.key === "Escape") {
        onEscape()
        return
      }

      if (e.key === "Tab" && headerRef.current) {
        const focusableElements = Array.from(
          headerRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        ).filter((element) => element.getClientRects().length > 0)

        if (focusableElements.length === 0) return

        const firstElement = focusableElements[0]
        const lastElement = focusableElements[focusableElements.length - 1]

        if (e.shiftKey && document.activeElement === firstElement) {
          e.preventDefault()
          lastElement.focus()
        } else if (!e.shiftKey && document.activeElement === lastElement) {
          e.preventDefault()
          firstElement.focus()
        }
      }
    }

    document.addEventListener("keydown", handleKeyDown)
    return () => document.removeEventListener("keydown", handleKeyDown)
  }, [mobileOpen])

  // Locked until the panel has gone, so the page doesn't scroll under the fade.
  const menuShown = menu.status !== "closed"
  useEffect(() => {
    if (menuShown) {
      const originalStyle = window.getComputedStyle(document.body).overflow
      document.body.style.overflow = "hidden"

      const scrollBarWidth =
        window.innerWidth - document.documentElement.clientWidth
      document.body.style.paddingRight = `${scrollBarWidth}px`

      return () => {
        document.body.style.overflow = originalStyle
        document.body.style.paddingRight = ""
      }
    }
  }, [menuShown])

  return (
    <header
      ref={headerRef}
      // The page keeps focused elements clear of this sticky bar (globals.css).
      data-sticky-header=""
      className={cn(
        "sticky top-0 z-50 w-full backdrop-blur-sm transition-colors duration-300 motion-reduce:transition-none",
        mobileOpen ? "bg-background" : "bg-background/65"
      )}
    >
      {/* From lg up: seven links, Theme and Sign in don't fit a 768 px tablet (#174).
          Only the room between the links and the account changes width (#330, docs/product-ux.md). */}
      <nav className="mx-auto hidden max-w-6xl grid-cols-[auto_1fr_auto] items-center gap-4 px-6 py-5 lg:grid">
        {/* A set width: the word is a few pixels narrower until Inter loads. */}
        <Link
          to="/"
          className="flex min-h-11 min-w-30 items-center"
          onClick={(event) => scrollWindowToTop(event)}
        >
          <BrandMark />
        </Link>

        <div className="flex items-center gap-1">
          <NavLinks className={navItemClass} />
        </div>

        <div className="flex items-center justify-end gap-1">
          {showBarCta ? (
            // It comes and goes in the room before Theme, which holds no space for it,
            // so Theme and Sign in stay put. Below 1280 px that room is too narrow.
            <CoursesCta className="me-2 hidden motion-safe:animate-in motion-safe:fade-in xl:inline-flex" />
          ) : null}
          <ThemeMenu placement="topBar" />
          <AccountSlot viewer={viewer} />
        </div>
      </nav>

      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5 lg:hidden">
        {/* Hidden keeps its space, so the bar doesn't jump when it comes back.
            Padding makes the whole mark a 44 px target without moving the diamond. */}
        <Link
          to="/"
          inert={hidePhoneMark}
          aria-hidden={hidePhoneMark ? true : undefined}
          className={cn(
            "-ms-2 flex min-h-11 min-w-11 items-center rounded-md px-2 transition-[opacity,visibility] duration-200 motion-reduce:transition-none",
            hidePhoneMark && "invisible opacity-0"
          )}
          onClick={(event) => {
            scrollWindowToTop(event)
            closeMenu()
          }}
        >
          {/* At the top, under 400 px, the word would push "Sign in" onto two lines. */}
          <BrandMark
            wordClassName={
              phoneAtTop
                ? "sr-only min-[25rem]:not-sr-only"
                : "max-[25rem]:motion-safe:animate-in max-[25rem]:motion-safe:fade-in"
            }
          />
        </Link>

        <div className="flex items-center gap-1">
          {/* Back at the top, or from the open menu (#251). */}
          {phoneAtTop ? <ThemeMenu placement="topBar" /> : null}
          <AccountSlot viewer={viewer} onNavigate={closeMenu} />
          <Button
            type="button"
            variant="ghost"
            size="icon-touch"
            // Named like the app's own phone menu; the glyph alone says nothing to a screen reader.
            aria-label="Navigation menu"
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav"
            onClick={() => send({ type: "TOGGLE" })}
          >
            <MenuGlyph open={mobileOpen} />
          </Button>
        </div>
      </div>

      {/* Like hbase.apache.org: a full-width panel under the bar that fades in
          and out (#123). It stays through the fade-out, out of reach. */}
      {menuShown ? (
        <nav
          id="mobile-nav"
          ref={panelRef}
          inert={!mobileOpen}
          onTransitionEnd={handlePanelTransitionEnd}
          className={cn(
            "absolute inset-x-0 top-full flex h-[calc(100dvh-100%)] flex-col gap-1 overflow-y-auto overscroll-contain bg-background px-6 py-4 transition-opacity duration-300 ease-out motion-reduce:transition-none lg:hidden starting:opacity-0",
            !mobileOpen && "opacity-0"
          )}
        >
          <NavLinks className={mobileNavItemClass} onNavigate={closeMenu} />
          {/* The open menu covers the hero, so its button is the only amber one.
              No shadow transition: in Safari its bottom edge blinked as the menu faded. */}
          {showCoursesCta ? (
            <CoursesCta
              className="mt-4 w-full transition-[color,background-color,border-color,translate]"
              onNavigate={closeMenu}
            />
          ) : null}
        </nav>
      ) : null}
    </header>
  )
}
