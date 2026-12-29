import { createRootRoute, createRoute } from "@tanstack/react-router"
import { act, fireEvent } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { useWorkspacePreload } from "~/src/hooks/site/use-workspace-preload"

import { becomeIdle, stubIdleCallback } from "~/src/lib/testing/lib/idle-callback"
import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { ROUTES } from "~/src/routes"

vi.mock(import("~/src/integrations/use-intl/i18n.messages"), { spy: true })

const rootRoute = createRootRoute()
const adminRoute = createRoute({ getParentRoute: () => rootRoute, path: "admin" })
const adminIndexRoute = createRoute({ getParentRoute: () => adminRoute, path: "/" })
const ordersRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: "orders",
  staticData: { namespace: NAMESPACES.PAGES.ADMIN.ORDERS },
})
const orderRoute = createRoute({ getParentRoute: () => adminRoute, path: "orders/$orderId" })
const administratorsRoute = createRoute({ getParentRoute: () => rootRoute, path: "administrators" })
const appRoute = createRoute({ getParentRoute: () => rootRoute, path: "app" })
const routeTree = rootRoute.addChildren([adminRoute.addChildren([adminIndexRoute, ordersRoute, orderRoute]), administratorsRoute, appRoute])

const pathOf = ({ fullPath }: { readonly fullPath: string }): string => fullPath

const AdminWorkspace = (): null => {
  useWorkspacePreload(ROUTES.ADMIN.INDEX)

  return null
}

const renderWorkspace = () => {
  const router = createTestRouter({ path: ROUTES.ADMIN.INDEX, routeTree })
  const loadRouteChunk = vi.spyOn(router, "loadRouteChunk").mockResolvedValue(undefined)
  const view = renderWithRouter({ router, ui: <AdminWorkspace /> })

  return { loadRouteChunk, view }
}

beforeEach(() => {
  stubIdleCallback()
  vi.mocked(preloadNamespaces).mockResolvedValue(undefined)
})

describe(useWorkspacePreload, () => {
  it("loads the code of the root route and of every workspace page without a path parameter once the visitor has interacted and the browser is idle", () => {
    const { loadRouteChunk } = renderWorkspace()

    becomeIdle()

    expect(loadRouteChunk).not.toHaveBeenCalled()

    fireEvent.pointerMove(document.body)
    becomeIdle()

    expect(loadRouteChunk.mock.calls.map(([route]) => pathOf(route))).toStrictEqual([
      ROUTES.HOME,
      ROUTES.ADMIN.INDEX,
      `${ROUTES.ADMIN.INDEX}/`,
      ROUTES.ADMIN.ORDERS.INDEX,
    ])
    expect(vi.mocked(preloadNamespaces).mock.calls.flatMap(([{ namespaces }]) => namespaces)).toStrictEqual([
      ...I18N.ROOT_NAMESPACES,
      NAMESPACES.PAGES.ADMIN.ORDERS,
    ])
  })

  it("loads nothing when the workspace goes away before the browser is idle", () => {
    const { loadRouteChunk, view } = renderWorkspace()

    fireEvent.pointerMove(document.body)
    view.unmount()
    becomeIdle()

    expect(loadRouteChunk).not.toHaveBeenCalled()
    expect(preloadNamespaces).not.toHaveBeenCalled()
  })

  it("keeps the page working when a chunk or its messages fail to load", async () => {
    const { loadRouteChunk } = renderWorkspace()
    loadRouteChunk.mockRejectedValue(new Error("offline"))
    vi.mocked(preloadNamespaces).mockRejectedValue(new Error("offline"))

    fireEvent.pointerMove(document.body)
    becomeIdle()
    await act(() => Promise.resolve())

    expect(loadRouteChunk).toHaveBeenCalledTimes(4)
  })
})
