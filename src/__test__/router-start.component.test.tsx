import { afterEach, expect, it, vi } from "vite-plus/test"

import type { recheckRefusedSession, recordUserDataOwner, rerouteRevalidatedSession } from "~/src/integrations/better-auth/auth.routes"

import { restoreLostPointerDowns } from "~/src/lib/lost-pointer-down"
import { moveFocusAfterNavigation } from "~/src/lib/navigation-focus"
import { isStaleBuildError } from "~/src/lib/stale-build"

import { getRouter } from "~/src/router"

vi.mock(import("~/src/integrations/better-auth/auth.routes"), async (importOriginal) => ({
  ...(await importOriginal()),
  recheckRefusedSession: vi.fn<typeof recheckRefusedSession>().mockResolvedValue(undefined),
  recordUserDataOwner: vi.fn<typeof recordUserDataOwner>(),
  rerouteRevalidatedSession: vi.fn<typeof rerouteRevalidatedSession>(),
}))

vi.mock(import("~/src/lib/lost-pointer-down"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, restoreLostPointerDowns: vi.fn(actual.restoreLostPointerDowns) }
})

vi.mock(import("~/src/lib/navigation-focus"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, moveFocusAfterNavigation: vi.fn(actual.moveFocusAfterNavigation) }
})

vi.mock("~/src/routeTree.gen", async () => {
  const { createRootRoute } = await import("@tanstack/react-router")

  return { routeTree: createRootRoute() }
})

afterEach(() => {
  vi.mocked(restoreLostPointerDowns).mockClear()
  vi.mocked(moveFocusAfterNavigation).mockClear()
})

it("starts the page's listeners with the router in the browser: Vite's failed preloads, lost presses and focus after navigation", () => {
  const router = getRouter()
  const failed = new Error("Unable to preload CSS for http://127.0.0.1:3000/_build/video-player-CQyycmlF.css")

  globalThis.dispatchEvent(Object.assign(new Event("vite:preloadError"), { payload: failed }))

  expect(isStaleBuildError(failed)).toBe(true)
  expect(restoreLostPointerDowns).toHaveBeenCalledOnce()
  expect(moveFocusAfterNavigation).toHaveBeenCalledExactlyOnceWith(router)
})
