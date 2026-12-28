import type { JSX, MouseEventHandler } from "react"

import { fireEvent, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { PAGE_MOTION } from "~/src/modules/_core/constants/page-motion"

import { useSectionLink } from "~/src/hooks/site/use-section-link"

import { stubMatchMedia } from "~/src/lib/testing/lib/match-media"
import { endScroll, scrollAnchoring } from "~/src/lib/testing/lib/scroll-anchoring"
import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { ROUTES } from "~/src/routes"

const LABEL = "See pricing"

const onClick = vi.fn<MouseEventHandler<HTMLAnchorElement>>()

const PricingLink = (): JSX.Element => {
  const pricing = useSectionLink({ hash: ELEMENT_IDS.MARKETING_SECTION.PRICING, onClick, to: ROUTES.HOME })

  return <a {...pricing}>{LABEL}</a>
}

const prefersReducedMotion = (matches: boolean) => {
  stubMatchMedia((query) => matches && query === PAGE_MOTION.REDUCED_QUERY)
}

const renderPricingLink = (path: string = ROUTES.HOME) => renderWithRouter({ router: createTestRouter({ path }), ui: <PricingLink /> })

afterEach(() => {
  endScroll()
  onClick.mockClear()
})

describe("use section link", () => {
  it("leads to the section of the page it is on without marking itself as the current page", () => {
    prefersReducedMotion(false)
    renderPricingLink()

    const link = screen.getByRole("link", { name: LABEL })

    expect(link).toHaveAttribute("href", `${ROUTES.HOME}#${ELEMENT_IDS.MARKETING_SECTION.PRICING}`)
    expect(link).not.toHaveAttribute("aria-current")
    expect(link).not.toHaveAttribute("class")
  })

  it.each([
    { motion: PAGE_MOTION.TRAVEL_SCROLL, reduced: false, way: "glides" },
    { motion: PAGE_MOTION.STEP_SCROLL, reduced: true, way: "steps" },
  ])(
    "$way to a section of the page the reader is on through the router, holding scroll anchoring off, and runs its own click handler",
    ({ motion, reduced }) => {
      prefersReducedMotion(reduced)
      const { router } = renderPricingLink()
      const navigate = vi.spyOn(router, "navigate").mockResolvedValue()

      fireEvent.click(screen.getByRole("link", { name: LABEL }))

      expect(onClick).toHaveBeenCalledOnce()
      expect(navigate).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ hash: ELEMENT_IDS.MARKETING_SECTION.PRICING, hashScrollIntoView: motion, to: ROUTES.HOME }),
      )
      expect(scrollAnchoring()).toBe("none")
    },
  )

  it("leaves the arrival from another page to the router, which lands on the section in one step", () => {
    prefersReducedMotion(false)
    const { router } = renderPricingLink(ROUTES.BLOG.INDEX)
    const navigate = vi.spyOn(router, "navigate").mockResolvedValue()

    fireEvent.click(screen.getByRole("link", { name: LABEL }))

    expect(navigate).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ hash: ELEMENT_IDS.MARKETING_SECTION.PRICING, to: ROUTES.HOME }),
    )
    expect(navigate.mock.calls[0]?.[0]).not.toHaveProperty("hashScrollIntoView")
    expect(scrollAnchoring()).toBe("")
  })
})
