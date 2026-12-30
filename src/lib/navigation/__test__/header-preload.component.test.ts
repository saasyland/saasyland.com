import { fireEvent } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { SITE_NAVIGATION } from "~/src/modules/_core/constants/site-navigation"
import { SESSION } from "~/src/modules/session/session.constants"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { preloadHeaderPages } from "~/src/lib/navigation/header-preload"
import { becomeIdle, cancelIdle, stubIdleCallback } from "~/src/lib/testing/lib/idle-callback"
import { showPage } from "~/src/lib/testing/lib/show-page"

import { getRouter } from "~/src/router"
import { ROUTES } from "~/src/routes"

const HEADER_PATHS = SITE_NAVIGATION.HEADER.map(({ to }) => to)

const PAGE_PATHS = SITE_NAVIGATION.HEADER.filter(({ signedIn }) => !signedIn).map(({ to }) => to)

const startRouter = () => {
  const router = getRouter()
  const preloadRoute = vi.spyOn(router, "preloadRoute").mockResolvedValue(undefined)
  const loadRouteChunk = vi.spyOn(router, "loadRouteChunk").mockResolvedValue(undefined)

  return { loadRouteChunk, preloadRoute, preloadedPaths: () => preloadRoute.mock.calls.map(([{ to }]) => to), router }
}

const interact = (): void => {
  fireEvent.pointerMove(document.body)
}

const showHeader = (): void => {
  const header = document.createElement("header")
  header.id = ELEMENT_IDS.SITE_HEADER
  document.body.append(header)
}

beforeEach(() => {
  stubIdleCallback()
  showHeader()
})

afterEach(() => {
  document.body.replaceChildren()
})

describe(preloadHeaderPages, () => {
  it("loads the page of every header entry once a visitor has interacted and the browser is idle, and not before", async () => {
    const { preloadRoute, preloadedPaths, router } = startRouter()
    showPage({ path: ROUTES.LICENCE, router })
    becomeIdle()

    expect(preloadRoute).not.toHaveBeenCalled()

    interact()

    expect(preloadRoute).not.toHaveBeenCalled()

    becomeIdle()

    await vi.waitFor(() => {
      expect(preloadedPaths()).toStrictEqual(HEADER_PATHS)
    })
  })

  it("loads only the code of the workspace the account link leads to, so a marketing page never runs the console's guard or loaders", async () => {
    const { loadRouteChunk, preloadedPaths, router } = startRouter()
    router.options.context.queryClient.setQueryData(getCurrentSessionQuery.queryKey, createAuthSessionFixture({ role: AUTH.ROLE.ADMIN }))
    showPage({ path: ROUTES.LICENCE, router })
    interact()
    becomeIdle()

    const [workspaceRoutes] = router.getMatchedRoutes(ROUTES.ADMIN.INDEX)

    await vi.waitFor(() => {
      expect(loadRouteChunk.mock.calls.map(([route]) => route)).toStrictEqual(workspaceRoutes)
    })

    expect(preloadedPaths()).toStrictEqual(PAGE_PATHS)

    router.options.context.queryClient.setQueryData(getCurrentSessionQuery.queryKey, null)
  })

  it("loads the pages of a signed-out visitor when the session that marked the page has ended", async () => {
    document.documentElement.toggleAttribute(SESSION.ATTRIBUTE, true)
    const readSession = vi.spyOn(getCurrentSessionQuery, "queryFn").mockResolvedValue(null)
    const { preloadedPaths, router } = startRouter()
    showPage({ path: ROUTES.LICENCE, router })
    interact()
    becomeIdle()

    await vi.waitFor(() => {
      expect(preloadedPaths()).toStrictEqual(HEADER_PATHS)
    })

    expect(readSession).toHaveBeenCalledOnce()
    expect(document.documentElement).not.toHaveAttribute(SESSION.ATTRIBUTE)
  })

  it("loads them again, all but the page on screen, once a visitor interacts with the next page", async () => {
    const { preloadedPaths, router } = startRouter()
    showPage({ path: ROUTES.LICENCE, router })
    interact()
    becomeIdle()
    showPage({ path: ROUTES.BLOG.INDEX, router })
    interact()
    becomeIdle()

    await vi.waitFor(() => {
      expect(preloadedPaths()).toStrictEqual([...HEADER_PATHS, ...HEADER_PATHS.filter((to) => to !== ROUTES.BLOG.INDEX)])
    })
  })

  it("keeps waiting while only the search or the hash of the page changes", () => {
    const { router } = startRouter()
    showPage({ path: ROUTES.LICENCE, router })
    interact()
    showPage({ path: ROUTES.LICENCE, router })

    expect(cancelIdle).not.toHaveBeenCalled()
  })

  it("loads nothing on a page without the header", async () => {
    document.body.replaceChildren()
    const { preloadRoute, router } = startRouter()
    showPage({ path: ROUTES.AUTH.SIGN_IN, router })
    interact()
    becomeIdle()
    await Promise.resolve()

    expect(preloadRoute).not.toHaveBeenCalled()
  })
})
