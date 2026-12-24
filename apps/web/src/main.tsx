import "./env"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { QueryClientProvider } from "@tanstack/react-query"
import { RouterProvider, createRouter } from "@tanstack/react-router"
import "@workspace/ui/globals.css"
import { SessionProvider } from "@/components/session-provider.tsx"
import { ThemeProvider } from "@/components/theme-provider.tsx"
import { startAnalytics } from "@/lib/analytics"
import { keptFirstAnswers } from "@/lib/first-answers"
import { keepInviteFromUrl } from "@/lib/invite"
import { createQueryClient, sessionQuery } from "@/lib/queries"
import { FIRST_RESPONSE_ATTRIBUTE } from "@/lib/seo"
import { endSession, followLearner } from "@/lib/session"
import { routeTree } from "@/routeTree.gen"

// One cache for every API call (src/lib/queries.ts). A session that ends
// mid-visit is forgotten, and the route guards send the learner to /signin.
const queryClient = createQueryClient({
  onUnauthorized: () => {
    // Already signed out: nothing to forget, and no reason to load again.
    if (queryClient.getQueryData(sessionQuery.queryKey) === null) return
    // Everything cached for them too, as signing out does.
    endSession(queryClient)
    void router.invalidate()
  },
})

const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultPreload: "intent",
  defaultStaleTime: 5000,
  // Hovering a link runs its loader every time; TanStack Query decides
  // whether that needs the network.
  defaultPreloadStaleTime: 0,
  scrollRestoration: true,
})

// Another tab signed someone else in, or signed out: the pages here load
// again for whoever it is now, and the guards send a signed-out tab to /signin (#396).
followLearner(queryClient, () => {
  void router.invalidate()
})

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router
  }
}

// The gate wrote this page's tags into the HTML for readers without JavaScript (#212).
// Each route's `head` writes the same ones, and keeps them right as the page changes.
for (const tag of document.head.querySelectorAll(
  `[${FIRST_RESPONSE_ATTRIBUTE}]`
)) {
  tag.remove()
}

// A visitor's first answers wait 3 hours at most (#387): reading them removes any that are older.
keptFirstAnswers()

// An invite link can open any page, such as a course; sign-up still finds the code.
keepInviteFromUrl()

// ?pseudo=long|rtl|cjk stretches or flips strings for layout tests.
if (import.meta.env.PREVIEWS) {
  void import("@/lib/pseudo-locale").then(({ startPseudoLocale }) => {
    startPseudoLocale()
  })
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <SessionProvider>
          <RouterProvider router={router} />
        </SessionProvider>
      </QueryClientProvider>
    </ThemeProvider>
  </StrictMode>
)

// After first paint: production-only PostHog (#211). No key means a no-op.
startAnalytics()
