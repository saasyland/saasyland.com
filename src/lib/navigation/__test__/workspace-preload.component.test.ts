import { trimPathRight } from "@tanstack/react-router"
import { fireEvent } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { preloadWorkspacePages } from "~/src/lib/navigation/workspace-preload"
import { becomeIdle, stubIdleCallback } from "~/src/lib/testing/lib/idle-callback"
import { showPage } from "~/src/lib/testing/lib/show-page"

import { getRouter } from "~/src/router"
import { ROUTES } from "~/src/routes"

vi.mock(import("~/src/integrations/use-intl/i18n.messages"), { spy: true })

const startRouter = () => {
  const router = getRouter()
  const loadRouteChunk = vi.spyOn(router, "loadRouteChunk").mockResolvedValue(undefined)

  return { loadRouteChunk, loadedPaths: () => loadRouteChunk.mock.calls.map(([{ fullPath }]) => trimPathRight(String(fullPath))), router }
}

const interact = (): void => {
  fireEvent.pointerMove(document.body)
}

beforeEach(() => {
  stubIdleCallback()
  vi.mocked(preloadNamespaces).mockResolvedValue(undefined)
})

describe(preloadWorkspacePages, () => {
  it.each([
    { namespace: NAMESPACES.PAGES.ADMIN.ORDERS, other: ROUTES.APP.LICENSE, page: ROUTES.ADMIN.ORDERS.INDEX, workspace: ROUTES.ADMIN.INDEX },
    { namespace: NAMESPACES.PAGES.LICENSE, other: ROUTES.ADMIN.ORDERS.INDEX, page: ROUTES.APP.LICENSE, workspace: ROUTES.APP.INDEX },
  ])(
    "loads the code and the texts of every page of $workspace once the visitor has interacted and the browser is idle",
    ({ namespace, other, page, workspace }) => {
      const { loadRouteChunk, loadedPaths, router } = startRouter()
      showPage({ path: workspace, router })
      becomeIdle()

      expect(loadRouteChunk).not.toHaveBeenCalled()

      interact()
      becomeIdle()

      expect(loadedPaths()).toStrictEqual(expect.arrayContaining([ROUTES.HOME, workspace, page]))
      expect(loadedPaths()).not.toContain(other)
      expect(loadedPaths().join("")).not.toContain("$")
      expect(vi.mocked(preloadNamespaces).mock.calls.flatMap(([{ namespaces }]) => namespaces)).toContain(namespace)
    },
  )

  it("loads nothing when the visitor leaves the workspace before the browser is idle", () => {
    const { loadRouteChunk, router } = startRouter()
    showPage({ path: ROUTES.ADMIN.INDEX, router })
    interact()
    showPage({ path: ROUTES.HOME, router })
    becomeIdle()

    expect(loadRouteChunk).not.toHaveBeenCalled()
  })

  it("loads nothing on a page outside the workspaces", () => {
    const { loadRouteChunk, router } = startRouter()
    showPage({ path: ROUTES.AUTH.SIGN_IN, router })
    interact()
    becomeIdle()

    expect(loadRouteChunk).not.toHaveBeenCalled()
    expect(preloadNamespaces).not.toHaveBeenCalled()
  })

  it("loads the other pages when the code of one and the texts fail to load", async () => {
    const { loadRouteChunk, loadedPaths, router } = startRouter()
    loadRouteChunk.mockRejectedValueOnce(new Error("offline"))
    vi.mocked(preloadNamespaces).mockRejectedValue(new Error("offline"))
    showPage({ path: ROUTES.ADMIN.INDEX, router })
    interact()
    becomeIdle()
    await Promise.resolve()

    expect(loadedPaths()).toContain(ROUTES.ADMIN.ORDERS.INDEX)
  })
})
