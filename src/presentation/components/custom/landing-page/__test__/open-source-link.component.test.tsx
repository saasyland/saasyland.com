import type { ReactElement } from "react"

import { QueryClient } from "@tanstack/react-query"
import { screen } from "@testing-library/react"
import { IntlProvider } from "use-intl"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { STAR_COUNT } from "~/src/modules/_core/constants/star-count"

import { renderWithRouter } from "~/src/lib/testing/render/render"

import { OpenSourceLink } from "~/src/presentation/components/custom/landing-page/open-source-link"

import german from "~/messages/de-DE/components.custom.repository-stars.json"
import english from "~/messages/en-US/components.custom.repository-stars.json"
import polish from "~/messages/pl-PL/components.custom.repository-stars.json"
import { APP_GITHUB_STARGAZERS_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const fetchStarsMock = vi.hoisted(() => vi.fn<() => Promise<number>>())

vi.mock(import("~/src/integrations/github/github.star-query"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, starCountQuery: { ...actual.starCountQuery, queryFn: fetchStarsMock } }
})

const MESSAGES = {
  [I18N.SUPPORTED_LOCALE.DE_DE]: german,
  [I18N.SUPPORTED_LOCALE.EN_US]: english,
  [I18N.SUPPORTED_LOCALE.PL_PL]: polish,
} as const satisfies Partial<Record<I18n["locale"], typeof english>>

const STARS = 54_321

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

const renderStars = ({
  locale = I18N.SUPPORTED_LOCALE.EN_US,
  ui,
}: {
  readonly locale?: keyof typeof MESSAGES
  readonly ui: ReactElement
}) =>
  renderWithRouter({
    queryClient,
    ui: (
      <IntlProvider
        locale={locale}
        messages={{ components: { custom: { "repository-stars": MESSAGES[locale] } } }}
        timeZone={I18N.DEFAULT_TIMEZONE}
      >
        {ui}
      </IntlProvider>
    ),
  })

const slotOf = (container: HTMLElement): Element | null => container.querySelector(`[${STAR_COUNT.SLOT}]`)

afterEach(() => {
  queryClient.clear()
  fetchStarsMock.mockReset()
  document.body.removeAttribute(STAR_COUNT.STAMP)
})

describe("repository stars", () => {
  it.each([I18N.SUPPORTED_LOCALE.EN_US, I18N.SUPPORTED_LOCALE.DE_DE, I18N.SUPPORTED_LOCALE.PL_PL] as const)(
    "shows the count the edge stamped on the page, formatted for %s, links it to the stargazers and names it for screen readers, without asking the server",
    async (locale) => {
      const shown = new Intl.NumberFormat(locale).format(STARS)
      document.body.setAttribute(STAR_COUNT.STAMP, String(STARS))

      const { container } = renderStars({ locale, ui: <OpenSourceLink /> })

      expect(slotOf(container)?.textContent).toBe(shown)
      expect(screen.getByRole("link", { name: `${MESSAGES[locale].starsLabel} ${shown}` })).toHaveAttribute(
        "href",
        APP_GITHUB_STARGAZERS_URL,
      )

      await Promise.resolve()

      expect(fetchStarsMock).not.toHaveBeenCalled()
    },
  )

  it("keeps the star count's button, with an empty slot for its placeholder, until a page without a stamp has fetched the count", async () => {
    fetchStarsMock.mockResolvedValue(STARS)

    const { container } = renderStars({ ui: <OpenSourceLink /> })

    expect(screen.getAllByRole("link")).toHaveLength(2)
    expect(slotOf(container)).toBeEmptyDOMElement()

    await vi.waitFor(() => {
      expect(slotOf(container)).toHaveTextContent("54,321")
    })
  })

  it("keeps the slot empty when neither the page nor the server knows the count", async () => {
    fetchStarsMock.mockRejectedValue(new Error("GitHub unavailable"))

    const { container } = renderStars({ ui: <OpenSourceLink /> })

    await vi.waitFor(() => {
      expect(fetchStarsMock).toHaveBeenCalledOnce()
    })

    expect(slotOf(container)).toBeEmptyDOMElement()
  })

  it("ignores a stamp that is not a count", async () => {
    document.body.setAttribute(STAR_COUNT.STAMP, "many")
    fetchStarsMock.mockResolvedValue(7)

    const { container } = renderStars({ ui: <OpenSourceLink /> })

    await vi.waitFor(() => {
      expect(slotOf(container)).toHaveTextContent("7")
    })
  })

  it("links the hero's open-source note to the open-source page, beside the star count", () => {
    document.body.setAttribute(STAR_COUNT.STAMP, "442")

    const { container } = renderStars({ ui: <OpenSourceLink /> })

    expect(screen.getByRole("link", { name: english.openSource })).toHaveAttribute("href", ROUTES.OPEN_SOURCE)
    expect(screen.getAllByRole("link")).toHaveLength(2)
    expect(container.querySelector("[data-slot=button-group-separator]")).toBeNull()
  })
})
