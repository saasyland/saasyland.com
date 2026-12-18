import { createRootRoute, createRoute } from "@tanstack/react-router"
import { act, fireEvent, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vite-plus/test"

import { createTestRouter, renderWithRouter } from "~/src/platform/testing/lib/render"

import { RouterLink } from "~/src/presentation/components/custom/router-link"

import { ROUTES } from "~/src/routes"

const START = "/start"
const PAGE = ROUTES.HOME
const NAME = "Checkout"

const docsRouter = () => {
  const rootRoute = createRootRoute()
  const routeTree = rootRoute.addChildren([
    createRoute({ getParentRoute: () => rootRoute, path: START }),
    createRoute({ getParentRoute: () => rootRoute, path: PAGE }),
  ])
  const router = createTestRouter({ path: START, routeTree })
  router.update({ ...router.options, defaultPreload: "intent", defaultPreloadDelay: 0 })

  return router
}

const renderLink = async () => {
  const router = docsRouter()
  await act(() => router.load())
  renderWithRouter({
    router,
    ui: (
      <RouterLink className="rounded-sm data-focus-visible:outline-2" to={PAGE}>
        {NAME}
      </RouterLink>
    ),
  })

  return router
}

describe("router link", () => {
  it("renders a React Aria link to the router's address of the page", async () => {
    expect.hasAssertions()
    await renderLink()

    const link = screen.getByRole("link", { name: NAME })
    expect(link).toHaveAttribute("href", PAGE)
    expect(link).toHaveClass("rounded-sm")
    expect(link).toHaveAttribute("data-react-aria-pressable", "true")
  })

  it("preloads its page when the pointer rests on it, as a router link does", async () => {
    expect.hasAssertions()
    const router = await renderLink()
    const preload = vi.spyOn(router, "preloadRoute")

    await act(async () => {
      fireEvent.mouseEnter(screen.getByRole("link", { name: NAME }))
      await vi.waitFor(() => {
        expect(preload).toHaveBeenCalledOnce()
      })
    })

    expect(preload.mock.calls[0]?.[0]).toMatchObject({ to: PAGE })
  })

  it("navigates through the router when pressed", async () => {
    expect.hasAssertions()
    const router = await renderLink()

    await userEvent.click(screen.getByRole("link", { name: NAME }))

    await vi.waitFor(() => {
      expect(router.state.location.pathname).toBe(PAGE)
    })
  })
})
