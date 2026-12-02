import type { ReactElement } from "react"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { cleanup, getDefaultNormalizer, render, screen } from "@testing-library/react"
import { IntlProvider } from "use-intl"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { starCountQuery } from "~/src/lib/github"

import { OpenSourceLink, RepositoryStars } from "~/src/presentation/components/custom/landing-page/components/repository-stars"

import german from "~/messages/de-DE/components.custom.repository-stars.json"
import english from "~/messages/en-US/components.custom.repository-stars.json"
import polish from "~/messages/pl-PL/components.custom.repository-stars.json"
import { APP_GITHUB_URL } from "~/src/presentation/branding"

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
  render(
    <QueryClientProvider client={queryClient}>
      <IntlProvider locale={locale} messages={{ components: { custom: { "repository-stars": MESSAGES[locale] } } }} timeZone="UTC">
        {ui}
      </IntlProvider>
    </QueryClientProvider>,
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
  ] as const)("shows the count the page was rendered with, formatted for $locale, and names it for screen readers", ({ locale, noun }) => {
    const shown = new Intl.NumberFormat(locale).format(STARS)
    queryClient.setQueryData(starCountQuery.queryKey, STARS)

    renderStars(<RepositoryStars />, locale)

    expect(screen.getByText(shown, { normalizer: EXACT })).toHaveAttribute("aria-hidden")
    expect(screen.getByText(`${shown}${NO_BREAK_SPACE}${noun}`, { normalizer: EXACT })).toHaveClass("sr-only")
    expect(fetchStarsMock).not.toHaveBeenCalled()
  })

  it("leaves the count out while no count has been fetched", () => {
    fetchStarsMock.mockRejectedValue(new Error("GitHub unavailable"))

    const { container } = renderStars(<RepositoryStars />)

    expect(container.firstElementChild).toBeEmptyDOMElement()
  })

  it("links the hero's open-source note to the repository with its star count", () => {
    queryClient.setQueryData(starCountQuery.queryKey, 442)

    renderStars(<OpenSourceLink />)

    expect(screen.getByRole("link", { name: `${english.openSource} 442${NO_BREAK_SPACE}stars on GitHub` })).toHaveAttribute(
      "href",
      APP_GITHUB_URL,
    )
  })

  it("names a single star in the singular", () => {
    queryClient.setQueryData(starCountQuery.queryKey, 1)

    renderStars(<OpenSourceLink />)

    expect(screen.getByRole("link", { name: `${english.openSource} 1${NO_BREAK_SPACE}star on GitHub` })).toBeVisible()
  })
})
