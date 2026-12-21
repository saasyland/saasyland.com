import { fireEvent, screen, waitFor, within } from "@testing-library/react"
import { IntlProvider, createTranslator } from "use-intl"
import { afterEach, assert, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { stubIdleObservers } from "~/src/platform/testing/lib/idle-observers"
import { stubMatchMedia } from "~/src/platform/testing/lib/match-media"
import { present } from "~/src/platform/testing/lib/present"
import { renderWithRouter } from "~/src/platform/testing/lib/render"

import { MotionProvider } from "~/src/providers/motion-provider"

import { getTestMessages, matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import {
  ANGULARPROJECTS_FACTS,
  ANGULARPROJECTS_URL,
  COURSE_PLATFORM_VALUES,
  PRODUCT_CASES,
  PRODUCT_CASE_STATUS,
  REACTPROJECTS_FACTS,
  REACTPROJECTS_URL,
} from "~/src/data/marketing"

import { CasesSection } from "~/src/presentation/components/custom/landing-page/sections/cases-section"

import english from "~/messages/en-US/pages.landing.json"

const caseText = (message: string): string =>
  matchedText(createTranslator({ locale: I18N.DEFAULT_LOCALE, messages: { message } }).markup("message", COURSE_PLATFORM_VALUES))

const renderCases = () =>
  renderWithRouter({
    ui: (
      <IntlProvider locale={I18N.DEFAULT_LOCALE} messages={getTestMessages(I18N.DEFAULT_LOCALE)} timeZone="UTC">
        <MotionProvider>
          <CasesSection />
        </MotionProvider>
      </IntlProvider>
    ),
  })

const glowOf = (item: Element): Element | null => item.querySelector(":scope > [aria-hidden]")

const caseCard = (name: string): HTMLElement => present(screen.getByRole("heading", { level: 3, name }).parentElement)

beforeEach(() => {
  stubIdleObservers()
  stubMatchMedia(() => true)
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe("customer cases", () => {
  it("shows every product with its status, kind, body and modules", () => {
    renderCases()

    expect(screen.getByRole("heading", { level: 2, name: english.cases.title })).toBeVisible()
    expect(screen.getAllByRole("heading", { level: 3 }).map(({ textContent }) => textContent)).toStrictEqual(
      PRODUCT_CASES.map(({ name }) => name),
    )

    for (const product of PRODUCT_CASES) {
      const card = caseCard(product.name)
      const item = english.cases.items[product.id]

      const meta = `${english.cases.status[product.status]}·${item.kind}`

      expect(within(card).getByText((_, element) => element?.textContent === meta, { selector: "p" })).toBeVisible()
      expect(within(card).getByText(caseText(item.body))).toBeVisible()
      expect(within(card).getByText(matchedText(item.modules))).toBeVisible()
    }
  })

  it("links each product whose waitlist is open to its site in a new tab, and leaves products that are not live unlinked", () => {
    renderCases()
    const linked = PRODUCT_CASES.filter((product) => product.status === PRODUCT_CASE_STATUS.WAITLIST)
    const unlinked = PRODUCT_CASES.filter((product) => product.status === PRODUCT_CASE_STATUS.LATER)

    expect(linked.map(({ name, url }) => [name, url])).toStrictEqual([
      [REACTPROJECTS_FACTS.reactprojects, REACTPROJECTS_URL],
      [ANGULARPROJECTS_FACTS.angularprojects, ANGULARPROJECTS_URL],
    ])

    for (const product of linked) {
      const link = within(caseCard(product.name)).getByRole("link", { name: product.name })

      expect(link).toHaveAttribute("href", product.url)
      expect(link).toHaveAttribute("target", "_blank")
      expect(link).toHaveAttribute("rel", "noreferrer")
    }

    expect(unlinked.length).toBeGreaterThan(0)

    for (const product of unlinked) {
      expect(within(caseCard(product.name)).queryByRole("link")).not.toBeInTheDocument()
    }

    expect(screen.getByRole("link", { name: english.cases.inviteCta })).toHaveAttribute(
      "href",
      "mailto:hello@saasyland.com?subject=Built%20on%20SaaSy%20Land",
    )
  })

  it("lays the products out in three columns from the large breakpoint and highlights only the hovered one", async () => {
    const { container } = renderCases()

    const grid = present(container.querySelector(".grid.gap-px"))

    const [first, second] = PRODUCT_CASES.map(({ name }) => caseCard(name).parentElement)
    assert(first, "Case cards are missing")
    assert(second, "Case cards are missing")

    expect(grid).toHaveClass("lg:grid-cols-3")

    fireEvent.mouseEnter(first)

    expect(first).toHaveClass("group")
    expect(glowOf(first)).toBeInTheDocument()
    expect(glowOf(second)).toBeNull()

    fireEvent.mouseEnter(second)

    expect(glowOf(second)).toBeInTheDocument()

    await waitFor(() => {
      expect(glowOf(first)).toBeNull()
    })
    fireEvent.mouseLeave(grid)
    await waitFor(() => {
      expect(glowOf(second)).toBeNull()
    })
  })
})
