import { type JSX, Suspense } from "react"

import { useMatches, useRouter } from "@tanstack/react-router"

import type { FileRouteTypes } from "~/src/routeTree.gen"

export const PagePending = ({ layout }: { readonly layout: FileRouteTypes["id"] }): JSX.Element | undefined => {
  const router = useRouter()

  const routeIds = useMatches({ select: (matches) => matches.map(({ routeId }) => routeId) })

  const page = routeIds
    .filter((routeId) => routeId.startsWith(`${layout}/`))
    .map((routeId) => router.routesById[routeId])
    .find(({ options }) => options.pendingComponent)
  if (!page?.options.pendingComponent) {
    return
  }

  return (
    <Suspense>
      <page.options.pendingComponent />
    </Suspense>
  )
}
