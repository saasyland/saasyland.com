import { QueryClient, QueryClientProvider, dehydrate, hydrate } from "@tanstack/react-query"
import { act, render, screen, waitFor } from "@testing-library/react"
import { IntlProvider } from "use-intl"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { redirectIfSignedIn } from "~/src/integrations/better-auth/auth.routes"
import { starCountQuery } from "~/src/integrations/github/github.star-query"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { LANDING } from "~/src/modules/_core/constants/landing"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"
import type { getCurrentSession } from "~/src/modules/session/use-cases/get-current-session"

import { ProofSection } from "~/src/presentation/components/custom/landing-page/proof-section"

import german from "~/messages/de-DE/pages.landing.proof.json"
import english from "~/messages/en-US/pages.landing.proof.json"
import { ROUTES } from "~/src/routes"

const fetchStarsMock = vi.hoisted(() => vi.fn<() => Promise<number>>())
const sessionRequest = vi.hoisted(() => vi.fn<typeof getCurrentSession>())

vi.mock(import("~/src/integrations/github/github.star-query"), async (importOriginal) => {
  const actual = await importOriginal()
  const { ENVIRONMENT } = await import("~/src/modules/_core/constants/environment")
  const staleTime = actual.starCountStaleTime(ENVIRONMENT.NAME.PRODUCTION)

  return { ...actual, starCountQuery: { ...actual.starCountQuery, queryFn: fetchStarsMock, staleTime } }
})

vi.mock(import("~/src/modules/session/use-cases/get-current-session"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, getCurrentSessionQuery: { ...actual.getCurrentSessionQuery, queryFn: sessionRequest } }
})

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

const shownValue = (label: string) => screen.getByText(label, { selector: "dt" }).nextElementSibling?.textContent

const renderProof = (locale: typeof I18N.SUPPORTED_LOCALE.EN_US | typeof I18N.SUPPORTED_LOCALE.DE_DE = I18N.SUPPORTED_LOCALE.EN_US) =>
  render(
    <QueryClientProvider client={queryClient}>
      <IntlProvider
        locale={locale}
        messages={{ pages: { landing: { proof: locale === I18N.SUPPORTED_LOCALE.DE_DE ? german : english } } }}
        timeZone={I18N.DEFAULT_TIMEZONE}
      >
        <ProofSection />
      </IntlProvider>
    </QueryClientProvider>,
  )

afterEach(() => {
  queryClient.clear()
  fetchStarsMock.mockReset()
})

describe("landing page proof statistics", () => {
  it.each([
    { facts: english.facts, locale: I18N.SUPPORTED_LOCALE.EN_US, number: new Intl.NumberFormat(I18N.SUPPORTED_LOCALE.EN_US) },
    { facts: german.facts, locale: I18N.SUPPORTED_LOCALE.DE_DE, number: new Intl.NumberFormat(I18N.SUPPORTED_LOCALE.DE_DE) },
  ] as const)("shows the counts measured from the repository in $locale", ({ facts, locale, number }) => {
    fetchStarsMock.mockResolvedValue(1)

    renderProof(locale)

    for (const [label, count] of [
      [facts.tests.label, REPOSITORY_FACTS.testFiles],
      [facts.components.label, REPOSITORY_FACTS.uiComponents],
      [facts.admin.label, REPOSITORY_FACTS.adminSections],
      [facts.languages.label, REPOSITORY_FACTS.languages],
    ] as const) {
      expect(shownValue(label)).toBe(number.format(count))
    }

    expect(screen.getByText(`React ${REPOSITORY_FACTS.reactMajor}`, { selector: "dd" })).toBeVisible()
    expect(screen.getByText(`TanStack v${REPOSITORY_FACTS.tanstackTableMajor}`, { selector: "dd" })).toBeVisible()
  })

  it.each([
    { label: english.facts.mau.label, locale: I18N.SUPPORTED_LOCALE.EN_US },
    { label: german.facts.mau.label, locale: I18N.SUPPORTED_LOCALE.DE_DE },
  ] as const)("prints the auth cost per user in the store currency, formatted for $locale", ({ label, locale }) => {
    fetchStarsMock.mockResolvedValue(1)

    renderProof(locale)

    expect(screen.getByText(label, { selector: "dt" }).nextElementSibling?.textContent).toBe(
      new Intl.NumberFormat(locale, I18N.FORMATS.number.price).format(LANDING.AUTH_COST_PER_USER),
    )
  })

  it.each([
    { formatted: "54,321", label: english.facts.stars.label, locale: I18N.SUPPORTED_LOCALE.EN_US },
    { formatted: "54.321", label: german.facts.stars.label, locale: I18N.SUPPORTED_LOCALE.DE_DE },
  ] as const)("formats the actual GitHub count for $locale", async ({ formatted, label, locale }) => {
    fetchStarsMock.mockResolvedValue(54_321)

    renderProof(locale)

    await waitFor(() => {
      expect(shownValue(label)).toBe(formatted)
    })
  })

  it("shows a genuine zero-star count", async () => {
    fetchStarsMock.mockResolvedValue(0)

    renderProof()

    await waitFor(() => {
      expect(shownValue(english.facts.stars.label)).toBe("0")
    })

    expect(screen.queryByText("—", { selector: "dd" })).not.toBeInTheDocument()
  })

  it("shows a count loaded by the server immediately without a client fetch", () => {
    queryClient.setQueryData(starCountQuery.queryKey, 54_321)

    renderProof()

    expect(shownValue(english.facts.stars.label)).toBe("54,321")
    expect(fetchStarsMock).not.toHaveBeenCalled()
  })

  it("keeps the count the page was rendered with when a route guard finds a signed-in visitor before the page hydrates", async () => {
    const server = new QueryClient()
    fetchStarsMock.mockResolvedValue(54_321)
    await server.query(starCountQuery)
    hydrate(queryClient, dehydrate(server))
    sessionRequest.mockResolvedValue(createAuthSessionFixture())

    await expect(redirectIfSignedIn({ context: { queryClient }, search: {} })).rejects.toHaveProperty("options.to", ROUTES.APP.INDEX)

    renderProof()

    expect(shownValue(english.facts.stars.label)).toBe("54,321")
    expect(fetchStarsMock).toHaveBeenCalledOnce()
  })

  it("keeps other facts visible while the GitHub request is pending, then displays its result", async () => {
    const response = Promise.withResolvers<number>()
    fetchStarsMock.mockReturnValue(response.promise)

    renderProof()

    expect(screen.getByText("100%", { selector: "dd" })).toBeVisible()
    expect(screen.queryByText("—", { selector: "dd" })).not.toBeInTheDocument()

    await act(async () => {
      response.resolve(54_321)
      await response.promise
    })
    await waitFor(() => {
      expect(shownValue(english.facts.stars.label)).toBe("54,321")
    })
  })

  it("keeps the last verified count visible when refreshing the server-function request fails", async () => {
    queryClient.setQueryData(starCountQuery.queryKey, 54_321, { updatedAt: 0 })
    fetchStarsMock.mockRejectedValue(new Error("Server function unavailable"))

    renderProof()

    await waitFor(() => {
      expect(queryClient.getQueryState(starCountQuery.queryKey)?.status).toBe("error")
    })

    expect(screen.getByText("GitHub stars", { selector: "dt" })).toBeVisible()
    expect(screen.getByText("100%", { selector: "dd" })).toBeVisible()
    expect(screen.queryByText("—", { selector: "dd" })).not.toBeInTheDocument()
    expect(shownValue(english.facts.stars.label)).toBe("54,321")
  })
})
