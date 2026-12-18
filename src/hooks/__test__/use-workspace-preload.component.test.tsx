import { createRootRoute, createRoute } from "@tanstack/react-router"
import { act, cleanup, fireEvent } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createTestRouter, renderWithRouter } from "~/src/platform/testing/lib/render"

import type * as I18nMessages from "~/src/integrations/use-intl/i18n.messages"

import { useWorkspacePreload } from "~/src/hooks/use-workspace-preload"

import { ROUTES } from "~/src/routes"

const ORDERS_NAMESPACE = "pages.admin.orders"

const preloadNamespaces = vi.hoisted(() => vi.fn<typeof I18nMessages.preloadNamespaces>())

vi.mock(import("~/src/integrations/use-intl/i18n.messages"), async (importOriginal) => ({ ...(await importOriginal()), preloadNamespaces }))

const rootRoute = createRootRoute()
const adminRoute = createRoute({ getParentRoute: () => rootRoute, path: "admin" })
const adminIndexRoute = createRoute({ getParentRoute: () => adminRoute, path: "/" })
const ordersRoute = createRoute({ getParentRoute: () => adminRoute, path: "orders", staticData: { namespaces: [ORDERS_NAMESPACE] } })
const orderRoute = createRoute({ getParentRoute: () => adminRoute, path: "orders/$orderId" })
const administratorsRoute = createRoute({ getParentRoute: () => rootRoute, path: "administrators" })
const appRoute = createRoute({ getParentRoute: () => rootRoute, path: "app" })
const routeTree = rootRoute.addChildren([adminRoute.addChildren([adminIndexRoute, ordersRoute, orderRoute]), administratorsRoute, appRoute])

const pathOf = ({ fullPath }: { readonly fullPath: string }): string => fullPath

const AdminWorkspace = (): null => {
  useWorkspacePreload(ROUTES.ADMIN.INDEX)

  return null
}

const idleCallbacks = new Map<number, IdleRequestCallback>()
let lastHandle = 0

const becomeIdle = (): void => {
  const callbacks = [...idleCallbacks.values()]
  idleCallbacks.clear()
  act(() => {
    for (const callback of callbacks) {
      callback({ didTimeout: false, timeRemaining: () => 0 })
    }
  })
}

const renderWorkspace = () => {
  const router = createTestRouter({ path: ROUTES.ADMIN.INDEX, routeTree })
  const loadRouteChunk = vi.spyOn(router, "loadRouteChunk").mockResolvedValue(undefined)
  const view = renderWithRouter({ router, ui: <AdminWorkspace /> })

  return { loadRouteChunk, view }
}

beforeEach(() => {
  idleCallbacks.clear()
  preloadNamespaces.mockReset()
  preloadNamespaces.mockResolvedValue(undefined)
  vi.stubGlobal("requestIdleCallback", (callback: IdleRequestCallback) => {
    lastHandle += 1
    idleCallbacks.set(lastHandle, callback)

    return lastHandle
  })
  vi.stubGlobal("cancelIdleCallback", (handle: number) => {
    idleCallbacks.delete(handle)
  })
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe("useWorkspacePreload", () => {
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
      ROUTES.ADMIN.ORDERS,
    ])
    expect(preloadNamespaces.mock.calls.flatMap(([{ namespaces }]) => namespaces)).toStrictEqual([ORDERS_NAMESPACE])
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
    preloadNamespaces.mockRejectedValue(new Error("offline"))

    fireEvent.pointerMove(document.body)
    becomeIdle()
    await act(() => Promise.resolve())

    expect(loadRouteChunk).toHaveBeenCalledTimes(4)
  })
})
