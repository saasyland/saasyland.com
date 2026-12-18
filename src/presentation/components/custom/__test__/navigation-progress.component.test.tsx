import { createRootRoute, createRoute } from "@tanstack/react-router"
import { act, screen } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { createTestRouter, renderWithRouter } from "~/src/platform/testing/lib/render"

import { NAVIGATION_PROGRESS_DELAY_MS } from "~/src/presentation/theme/timing"

import { NavigationProgress } from "~/src/presentation/components/custom/navigation-progress"

const PROGRESS = "[data-navigation-progress]"
const HOME = "/"
const SLOW = "/slow"

const slowRouter = (loaded: Promise<void>) => {
  const rootRoute = createRootRoute()
  const routeTree = rootRoute.addChildren([
    createRoute({ getParentRoute: () => rootRoute, path: HOME }),
    createRoute({ getParentRoute: () => rootRoute, loader: () => loaded, path: SLOW }),
  ])

  return createTestRouter({ path: HOME, routeTree })
}

describe("navigation progress", () => {
  it("renders nothing while no navigation is pending", async () => {
    expect.hasAssertions()
    const router = slowRouter(Promise.resolve())
    await router.load()

    const { container } = renderWithRouter({ router, ui: <NavigationProgress /> })

    expect(container.querySelector(PROGRESS)).not.toBeInTheDocument()
  })

  it("shows a bar, after its delay, for as long as a navigation is pending, and hides it from assistive technology", async () => {
    expect.hasAssertions()
    const loaded = Promise.withResolvers<void>()
    const router = slowRouter(loaded.promise)
    await router.load()
    const { container } = renderWithRouter({ router, ui: <NavigationProgress /> })

    let navigation = Promise.resolve()
    act(() => {
      navigation = router.navigate({ href: SLOW })
    })

    const bar = container.querySelector(PROGRESS)
    expect(bar).toHaveAttribute("aria-hidden", "true")
    expect(bar).toHaveAttribute("style", `animation-delay: ${String(NAVIGATION_PROGRESS_DELAY_MS)}ms;`)
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument()

    loaded.resolve()
    await act(() => navigation)

    expect(container.querySelector(PROGRESS)).not.toBeInTheDocument()
  })
})
