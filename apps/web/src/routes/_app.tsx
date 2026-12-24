import type { JSX } from "react"
import { createFileRoute, Outlet } from "@tanstack/react-router"
import { AppShell } from "@/components/app-shell"
import { useViewerIfAny } from "@/components/session-provider"
import { isPreviewName } from "@/lib/preview-name"
import { requireViewer } from "@/lib/session"

export const Route = createFileRoute("/_app")({
  beforeLoad: requireViewer(
    import.meta.env.PREVIEWS
      ? async (preview) =>
          isPreviewName(
            (await import("./_app/-components/dashboard-previews"))
              .previewNames,
            preview
          )
      : undefined
  ),
  component: AppLayout,
})

function AppLayout(): JSX.Element | null {
  const viewer = useViewerIfAny()
  // The session ended, here or in another tab: the guard above is on its way
  // to /signin, and these pages can't be drawn without a learner (#396).
  if (viewer === null) return null

  return (
    <AppShell>
      {/* Keyed by learner, so a page and its forms start again when someone else signs in from another tab. */}
      <Outlet key={viewer.id} />
    </AppShell>
  )
}
