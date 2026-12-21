import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { stubMatchMedia } from "~/src/platform/testing/lib/match-media"
import { createTestRouter, renderWithRouter } from "~/src/platform/testing/lib/render"
import { endScroll, scrollAnchoring } from "~/src/platform/testing/lib/scroll-anchoring"

import { REDUCED_MOTION_QUERY } from "~/src/modules/_core/constants/motion"

import { HomeLink } from "~/src/presentation/components/custom/navigation/home-link"

import { APP_NAME } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const MODIFIERS = ["altKey", "ctrlKey", "metaKey", "shiftKey"] as const

const scrollTo = vi.fn<(options: ScrollToOptions) => void>()

const prefersReducedMotion = (matches: boolean) => {
  stubMatchMedia((query) => matches && query === REDUCED_MOTION_QUERY)
}

const renderHomeLink = (path: string) => renderWithRouter({ router: createTestRouter({ path }), ui: <HomeLink /> })

const logo = () => screen.getByRole("link", { name: APP_NAME })

const clickPrevented = (init: MouseEventInit = {}): boolean => {
  let prevented = false
  const record = (event: MouseEvent): void => {
    prevented = event.defaultPrevented
    event.preventDefault()
  }
  document.addEventListener("click", record, { once: true })
  fireEvent.click(logo(), init)

  return prevented
}

beforeEach(() => {
  vi.stubGlobal("scrollTo", scrollTo)
  prefersReducedMotion(false)
})

afterEach(() => {
  endScroll()
  cleanup()
  vi.clearAllMocks()
  vi.unstubAllGlobals()
})

describe("logo on the landing page", () => {
  it("scrolls back to the top, with scroll anchoring held off until it arrives, instead of reloading the page it is already on", async () => {
    const user = userEvent.setup({ delay: null })
    const { router } = renderHomeLink(ROUTES.HOME)
    const load = vi.spyOn(router, "load")

    await user.click(logo())

    expect(logo()).toHaveAttribute("href", ROUTES.HOME)
    expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ behavior: "smooth", top: 0 })
    expect(scrollAnchoring()).toBe("none")
    expect(load).not.toHaveBeenCalled()
    expect(router.history.location.pathname).toBe(ROUTES.HOME)
  })

  it("jumps straight back to the top when the visitor prefers reduced motion", async () => {
    const user = userEvent.setup({ delay: null })
    prefersReducedMotion(true)
    renderHomeLink(ROUTES.HOME)

    await user.click(logo())

    expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ behavior: "instant", top: 0 })
  })

  it("clears the section hash without adding a history entry or resetting the smooth scroll", async () => {
    const user = userEvent.setup({ delay: null })
    const { router } = renderHomeLink(`${ROUTES.HOME}#pricing`)
    const entries = router.history.length

    await user.click(logo())

    expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ behavior: "smooth", top: 0 })

    await waitFor(() => {
      expect(router.state.location.hash).toBe("")
    })

    expect(router.history.location.hash).toBe("")
    expect(router.history).toHaveLength(entries)
  })

  it.each(MODIFIERS)("leaves a click with %s to the browser so it can open a new tab", (modifier) => {
    const { router } = renderHomeLink(ROUTES.HOME)
    const load = vi.spyOn(router, "load")

    expect(clickPrevented({ [modifier]: true })).toBe(false)
    expect(scrollTo).not.toHaveBeenCalled()
    expect(load).not.toHaveBeenCalled()
  })
})

describe("logo on another page", () => {
  it("navigates home as a normal link", async () => {
    const user = userEvent.setup({ delay: null })
    const { router } = renderHomeLink(ROUTES.BLOG.INDEX)

    await user.click(logo())

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(ROUTES.HOME)
    })

    expect(scrollTo).not.toHaveBeenCalled()
    expect(scrollAnchoring()).toBe("")
  })
})

describe("logo in the mobile menu", () => {
  it.each([ROUTES.HOME, ROUTES.BLOG.INDEX])("lets the menu close when it is chosen on %s", async (path) => {
    const user = userEvent.setup({ delay: null })
    const onClick = vi.fn<() => void>()
    renderWithRouter({ router: createTestRouter({ path }), ui: <HomeLink onClick={onClick} /> })

    await user.click(logo())

    expect(onClick).toHaveBeenCalledOnce()
  })
})
