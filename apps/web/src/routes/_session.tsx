import type { JSX } from "react"
import { createFileRoute, Outlet } from "@tanstack/react-router"
import { isPreviewName } from "@/lib/preview-name"
import { requireViewer } from "@/lib/session"
import { SessionShell } from "./_session/-components/SessionShell"

// Distraction-free shell for study sessions: no app sidebar, no marketing chrome.
// Pathless, so `/study/$courseId` keeps its URL. Providers live in `main.tsx`.
export const Route = createFileRoute("/_session")({
  beforeLoad: requireViewer(
    import.meta.env.PREVIEWS
      ? async (preview) =>
          isPreviewName(
            (await import("./_session/-components/study-previews"))
              .studyPreviewNames,
            preview
          )
      : undefined
  ),
  component: SessionLayout,
})

function SessionLayout(): JSX.Element {
  return (
    <SessionShell>
      <Outlet />
    </SessionShell>
  )
}
