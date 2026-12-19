import type { JSX } from "react"

import { usePendingRoute } from "~/src/hooks/use-pending-route"

export const AdminCourseSectionPending = (): JSX.Element | undefined => {
  const Page = usePendingRoute("/admin/courses")?.options.pendingComponent

  return Page && <Page />
}
