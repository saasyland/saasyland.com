import { fireEvent, screen, waitFor, within } from "@testing-library/react"
import { IntlProvider, createTranslator } from "use-intl"
import { assert, beforeEach, describe, expect, it } from "vite-plus/test"

import { MotionProvider } from "~/src/providers/motion-provider"

import { getTestMessages, matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { COURSE_PLATFORMS } from "~/src/modules/_core/constants/course-platforms"
import { LANDING } from "~/src/modules/_core/constants/landing"

import { stubMatchMedia } from "~/src/lib/testing/lib/match-media"
import { present } from "~/src/lib/testing/lib/present"
import { renderWithRouter } from "~/src/lib/testing/render/render"

import { CasesSection } from "~/src/presentation/components/custom/landing-page/cases-section"

import english from "~/messages/en-US/pages.landing.json"

const caseText = (message: string): string =>
  matchedText(createTranslator({ locale: I18N.DEFAULT_LOCALE, messages: { message } }).markup("message", COURSE_PLATFORMS))

const renderCases = () =>
  renderWithRouter({
    ui: (
      <IntlProvider locale={I18N.DEFAULT_LOCALE} messages={getTestMessages(I18N.DEFAULT_LOCALE)} timeZone={I18N.DEFAULT_TIMEZONE}>
        <MotionProvider>
          <CasesSection />
        </MotionProvider>
      </IntlProvider>
    ),
  })

const glowOf = (item: Element): Element | null => item.querySelector(":scope > [aria-hidden]")

const caseCard = (name: string): HTMLElement => present(screen.getByRole("heading", { level: 3, name }).parentElement)

beforeEach(() => {
  stubMatchMedia(() => true)
})

describe("customer cases", () => {
  it("shows every product with its status, kind, body and modules", () => {
    renderCases()

    expect(screen.getByRole("heading", { level: 2, name: english.cases.title })).toBeVisible()
    expect(screen.getAllByRole("heading", { level: 3 }).map(({ textContent }) => textContent)).toStrictEqual(
      LANDING.PRODUCT_CASES.map(({ name }) => name),
    )

    for (const product of LANDING.PRODUCT_CASES) {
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
    const linked = LANDING.PRODUCT_CASES.filter((product) => product.status === LANDING.PRODUCT_CASE_STATUS.WAITLIST)
    const unlinked = LANDING.PRODUCT_CASES.filter((product) => product.status === LANDING.PRODUCT_CASE_STATUS.LATER)

    expect(linked.map(({ name, url }) => [name, url])).toStrictEqual([
      [COURSE_PLATFORMS.reactprojects, `https://${COURSE_PLATFORMS.reactprojects}`],
      [COURSE_PLATFORMS.angularprojects, `https://${COURSE_PLATFORMS.angularprojects}`],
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

    const [first, second] = LANDING.PRODUCT_CASES.map(({ name }) => caseCard(name).parentElement)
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
