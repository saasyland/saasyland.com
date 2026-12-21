import type { JSX } from "react"
import { renderToString } from "react-dom/server"

import { QueryClient } from "@tanstack/react-query"
import { act, cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { TestProviders, createTestRouter } from "~/src/platform/testing/lib/render"

import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { STEP_SCROLL, TRAVEL_SCROLL } from "~/src/modules/_core/constants/motion"

import { useHashScroll } from "~/src/hooks/use-hash-scroll"

import { ROUTES } from "~/src/routes"

const [, OTHER_LOCALE] = I18N.SUPPORTED_LOCALES

const preference = { matches: false }
const listeners = new Set<() => void>()

const stubMotionPreference = () => {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      addEventListener: (_type: string, listener: () => void) => {
        listeners.add(listener)
      },

      matches: preference.matches,

      removeEventListener: (_type: string, listener: () => void) => {
        listeners.delete(listener)
      },
    })),
  )
}

const preferReducedMotion = (matches: boolean) => {
  preference.matches = matches
  act(() => {
    for (const listener of listeners) {
      listener()
    }
  })
}

const HomeScroll = (): JSX.Element => {
  const hashScroll = useHashScroll()

  return <output>{hashScroll(ROUTES.HOME).hashScrollIntoView?.behavior}</output>
}

const withRouter = (path: string): JSX.Element => (
  <TestProviders queryClient={new QueryClient()} router={createTestRouter({ path })}>
    <HomeScroll />
  </TestProviders>
)

const shownScroll = (): string => screen.getByRole("status").textContent

afterEach(() => {
  cleanup()
  preference.matches = false
  listeners.clear()
  vi.unstubAllGlobals()
})

describe("use hash scroll", () => {
  it("renders the glide on the server, where no motion preference is known", () => {
    expect(renderToString(withRouter(ROUTES.HOME))).toBe(`<output>${TRAVEL_SCROLL.behavior}</output>`)
  })

  it("glides to a section of the page the reader is on, also under a language prefix, and follows the motion preference", () => {
    stubMotionPreference()
    const { unmount } = render(withRouter(localizePathname({ locale: OTHER_LOCALE, pathname: ROUTES.HOME })))

    expect(shownScroll()).toBe(TRAVEL_SCROLL.behavior)

    preferReducedMotion(true)
    expect(shownScroll()).toBe(STEP_SCROLL.behavior)

    preferReducedMotion(false)
    expect(shownScroll()).toBe(TRAVEL_SCROLL.behavior)

    unmount()
    expect(listeners.size).toBe(0)
  })

  it("leaves the arrival from another page to the router, which lands on the section in one step", () => {
    stubMotionPreference()
    render(withRouter(ROUTES.BLOG.INDEX))

    expect(shownScroll()).toBe("")
  })
})
