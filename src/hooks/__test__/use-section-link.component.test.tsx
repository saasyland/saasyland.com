import type { JSX, MouseEventHandler } from "react"

import { cleanup, fireEvent, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { stubMatchMedia } from "~/src/platform/testing/lib/match-media"
import { present } from "~/src/platform/testing/lib/present"
import { createTestRouter, renderWithRouter } from "~/src/platform/testing/lib/render"
import { endScroll, scrollAnchoring } from "~/src/platform/testing/lib/scroll-anchoring"

import { REDUCED_MOTION_QUERY, STEP_SCROLL, TRAVEL_SCROLL } from "~/src/modules/_core/constants/motion"

import { useSectionLink } from "~/src/hooks/use-section-link"

import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"

import { ROUTES } from "~/src/routes"

const LABEL = "See pricing"

const onClick = vi.fn<MouseEventHandler<HTMLAnchorElement>>()

const PricingLink = (): JSX.Element => {
  const pricing = useSectionLink({ hash: MARKETING_SECTION_IDS.PRICING, onClick, to: ROUTES.HOME })

  return <a {...pricing}>{LABEL}</a>
}

const prefersReducedMotion = (matches: boolean) => {
  stubMatchMedia((query) => matches && query === REDUCED_MOTION_QUERY)
}

const renderPricingLink = (path: string = ROUTES.HOME) => renderWithRouter({ router: createTestRouter({ path }), ui: <PricingLink /> })

afterEach(() => {
  endScroll()
  cleanup()
  onClick.mockClear()
  vi.unstubAllGlobals()
})

describe("use section link", () => {
  it("leads to the section of the page it is on without marking itself as the current page", () => {
    prefersReducedMotion(false)
    renderPricingLink()

    const link = screen.getByRole("link", { name: LABEL })

    expect(link).toHaveAttribute("href", `${ROUTES.HOME}#${MARKETING_SECTION_IDS.PRICING}`)
    expect(link).not.toHaveAttribute("aria-current")
    expect(link).not.toHaveAttribute("class")
  })

  it.each([
    { motion: TRAVEL_SCROLL, reduced: false, way: "glides" },
    { motion: STEP_SCROLL, reduced: true, way: "steps" },
  ])(
    "$way to a section of the page the reader is on through the router, holding scroll anchoring off, and runs its own click handler",
    ({ motion, reduced }) => {
      prefersReducedMotion(reduced)
      const { router } = renderPricingLink()
      const navigate = vi.spyOn(router, "navigate").mockResolvedValue()

      fireEvent.click(screen.getByRole("link", { name: LABEL }))

      expect(onClick).toHaveBeenCalledOnce()
      expect(navigate).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ hash: MARKETING_SECTION_IDS.PRICING, hashScrollIntoView: motion, to: ROUTES.HOME }),
      )
      expect(scrollAnchoring()).toBe("none")
    },
  )

  it("leaves the arrival from another page to the router, which lands on the section in one step", () => {
    prefersReducedMotion(false)
    const { router } = renderPricingLink(ROUTES.BLOG.INDEX)
    const navigate = vi.spyOn(router, "navigate").mockResolvedValue()

    fireEvent.click(screen.getByRole("link", { name: LABEL }))

    expect(navigate).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ hash: MARKETING_SECTION_IDS.PRICING, to: ROUTES.HOME }))

    const [navigation] = present(navigate.mock.lastCall)

    expect(navigation).not.toHaveProperty("hashScrollIntoView")
    expect(scrollAnchoring()).toBe("")
  })
})
