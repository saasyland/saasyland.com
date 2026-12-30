import type { JSX } from "react"
import { renderToString } from "react-dom/server"

import { QueryClient } from "@tanstack/react-query"
import { act, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { PAGE_MOTION } from "~/src/modules/_core/constants/page-motion"

import { useHashScroll } from "~/src/hooks/site/use-hash-scroll"

import { createTestRouter } from "~/src/lib/testing/render/render"
import { TestProviders } from "~/src/lib/testing/render/test-providers"

import { ROUTES } from "~/src/routes"

const [, OTHER_LOCALE] = I18N.SUPPORTED_LOCALES

const preference = { matches: false }
const listeners = new Set<() => void>()

const stubMotionPreference = () => {
  vi.stubGlobal("matchMedia", () => ({
    addEventListener: (_type: string, listener: () => void) => {
      listeners.add(listener)
    },

    matches: preference.matches,

    removeEventListener: (_type: string, listener: () => void) => {
      listeners.delete(listener)
    },
  }))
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
  preference.matches = false
  listeners.clear()
})

describe("use hash scroll", () => {
  it("renders the glide on the server, where no motion preference is known", () => {
    expect(renderToString(withRouter(ROUTES.HOME))).toBe(`<output>${PAGE_MOTION.TRAVEL_SCROLL.behavior}</output>`)
  })

  it("glides to a section of the page the reader is on, also under a language prefix, and follows the motion preference", () => {
    stubMotionPreference()
    const { unmount } = render(withRouter(localizePathname({ locale: OTHER_LOCALE, pathname: ROUTES.HOME })))

    expect(shownScroll()).toBe(PAGE_MOTION.TRAVEL_SCROLL.behavior)

    preferReducedMotion(true)

    expect(shownScroll()).toBe(PAGE_MOTION.STEP_SCROLL.behavior)

    preferReducedMotion(false)

    expect(shownScroll()).toBe(PAGE_MOTION.TRAVEL_SCROLL.behavior)

    unmount()

    expect(listeners.size).toBe(0)
  })

  it("leaves the arrival from another page to the router, which lands on the section in one step", () => {
    stubMotionPreference()
    render(withRouter(ROUTES.BLOG.INDEX))

    expect(shownScroll()).toBe("")
  })
})
