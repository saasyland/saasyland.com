import type { ReactElement } from "react"

import { QueryClient } from "@tanstack/react-query"
import { cleanup, getDefaultNormalizer, screen } from "@testing-library/react"
import { IntlProvider } from "use-intl"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { renderWithRouter } from "~/src/platform/testing/lib/render"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { starCountQuery } from "~/src/lib/github"

import { OpenSourceLink, RepositoryButtonGroup } from "~/src/presentation/components/custom/landing-page/components/repository-stars"

import german from "~/messages/de-DE/components.custom.repository-stars.json"
import english from "~/messages/en-US/components.custom.repository-stars.json"
import polish from "~/messages/pl-PL/components.custom.repository-stars.json"
import { APP_GITHUB_STARGAZERS_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const fetchStarsMock = vi.hoisted(() => vi.fn<() => Promise<number>>())

vi.mock(import("~/src/lib/github"), async (importOriginal) => {
  const actual = await importOriginal()
  return { ...actual, starCountQuery: { ...actual.starCountQuery, queryFn: fetchStarsMock } }
})

const MESSAGES = { "de-DE": german, "en-US": english, "pl-PL": polish } as const satisfies Partial<Record<SupportedLocale, typeof english>>

const STARS = 54_321

const NO_BREAK_SPACE = "\u00A0"

const EXACT = getDefaultNormalizer({ collapseWhitespace: false })

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

const renderStars = (ui: ReactElement, locale: keyof typeof MESSAGES = "en-US") =>
  renderWithRouter(
    <IntlProvider locale={locale} messages={{ components: { custom: { "repository-stars": MESSAGES[locale] } } }} timeZone="UTC">
      {ui}
    </IntlProvider>,
    { queryClient },
  )

afterEach(() => {
  cleanup()
  queryClient.clear()
  fetchStarsMock.mockReset()
})

describe("repository stars", () => {
  it.each([
    { locale: "en-US", noun: "stars on GitHub" },
    { locale: "de-DE", noun: "Sterne auf GitHub" },
    { locale: "pl-PL", noun: "gwiazdek na GitHubie" },
  ] as const)(
    "links the count the page was rendered with, formatted for $locale, to the stargazers and names it for screen readers",
    ({ locale, noun }) => {
      const shown = new Intl.NumberFormat(locale).format(STARS)
      queryClient.setQueryData(starCountQuery.queryKey, STARS)

      renderStars(<OpenSourceLink />, locale)

      expect(screen.getByText(shown, { normalizer: EXACT })).toHaveAttribute("aria-hidden")
      expect(screen.getByRole("link", { name: `${shown}${NO_BREAK_SPACE}${noun}` })).toHaveAttribute("href", APP_GITHUB_STARGAZERS_URL)
      expect(fetchStarsMock).not.toHaveBeenCalled()
    },
  )

  it("leaves the star count's button out while no count has been fetched", () => {
    fetchStarsMock.mockRejectedValue(new Error("GitHub unavailable"))

    renderStars(<OpenSourceLink />)

    expect(screen.getAllByRole("link")).toHaveLength(1)
  })

  it("links the hero's open-source note to the open-source page, beside the star count", () => {
    queryClient.setQueryData(starCountQuery.queryKey, 442)

    const { container } = renderStars(<OpenSourceLink />)

    expect(screen.getByRole("link", { name: english.openSource })).toHaveAttribute("href", ROUTES.OPEN_SOURCE)
    expect(screen.getAllByRole("link")).toHaveLength(2)
    expect(container.querySelector("[data-slot=button-group-separator]")).toBeNull()
  })

  it("names a single star in the singular", () => {
    queryClient.setQueryData(starCountQuery.queryKey, 1)

    renderStars(<OpenSourceLink />)

    expect(screen.getByRole("link", { name: `1${NO_BREAK_SPACE}star on GitHub` })).toBeVisible()
  })

  it("divides a filled group's star count from its first button with a separator", () => {
    queryClient.setQueryData(starCountQuery.queryKey, 7)

    const { container } = renderStars(
      <RepositoryButtonGroup variant="default">
        <a href={ROUTES.OPEN_SOURCE}>{english.openSource}</a>
      </RepositoryButtonGroup>,
    )

    expect(container.querySelector("[data-slot=button-group-separator]")).toBeInTheDocument()
  })
})
