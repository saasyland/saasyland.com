import type { ReactElement } from "react"

import { QueryClient } from "@tanstack/react-query"
import { cleanup, screen } from "@testing-library/react"
import { IntlProvider } from "use-intl"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { renderWithRouter } from "~/src/platform/testing/lib/render"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { STAR_COUNT_SLOT, STAR_COUNT_STAMP } from "~/src/data/repository-stars"

import { OpenSourceLink, RepositoryButtonGroup } from "~/src/presentation/components/custom/landing-page/components/repository-stars"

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

const MESSAGES = { "de-DE": german, "en-US": english, "pl-PL": polish } as const satisfies Partial<Record<SupportedLocale, typeof english>>

const STARS = 54_321

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

const renderStars = ({ locale = "en-US", ui }: { readonly locale?: keyof typeof MESSAGES; readonly ui: ReactElement }) =>
  renderWithRouter({
    queryClient,
    ui: (
      <IntlProvider locale={locale} messages={{ components: { custom: { "repository-stars": MESSAGES[locale] } } }} timeZone="UTC">
        {ui}
      </IntlProvider>
    ),
  })

const slotOf = (container: HTMLElement): Element | null => container.querySelector(`[${STAR_COUNT_SLOT}]`)

afterEach(() => {
  cleanup()
  queryClient.clear()
  fetchStarsMock.mockReset()
  document.body.removeAttribute(STAR_COUNT_STAMP)
})

describe("repository stars", () => {
  it.each(["en-US", "de-DE", "pl-PL"] as const)(
    "shows the count the edge stamped on the page, formatted for %s, links it to the stargazers and names it for screen readers, without asking the server",
    async (locale) => {
      const shown = new Intl.NumberFormat(locale).format(STARS)
      document.body.setAttribute(STAR_COUNT_STAMP, String(STARS))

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
    document.body.setAttribute(STAR_COUNT_STAMP, "many")
    fetchStarsMock.mockResolvedValue(7)

    const { container } = renderStars({ ui: <OpenSourceLink /> })

    await vi.waitFor(() => {
      expect(slotOf(container)).toHaveTextContent("7")
    })
  })

  it("links the hero's open-source note to the open-source page, beside the star count", () => {
    document.body.setAttribute(STAR_COUNT_STAMP, "442")

    const { container } = renderStars({ ui: <OpenSourceLink /> })

    expect(screen.getByRole("link", { name: english.openSource })).toHaveAttribute("href", ROUTES.OPEN_SOURCE)
    expect(screen.getAllByRole("link")).toHaveLength(2)
    expect(container.querySelector("[data-slot=button-group-separator]")).toBeNull()
  })

  it("divides a filled group's star count from its first button with a separator", () => {
    document.body.setAttribute(STAR_COUNT_STAMP, "7")

    const { container } = renderStars({
      ui: (
        <RepositoryButtonGroup variant="default">
          <a href={ROUTES.OPEN_SOURCE}>{english.openSource}</a>
        </RepositoryButtonGroup>
      ),
    })

    expect(container.querySelector("[data-slot=button-group-separator]")).toBeInTheDocument()
  })
})
