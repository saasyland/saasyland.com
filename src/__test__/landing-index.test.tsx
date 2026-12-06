import { renderToString } from "react-dom/server"

import { QueryClientProvider } from "@tanstack/react-query"
import { createMemoryHistory } from "@tanstack/react-router"
import { IntlProvider } from "use-intl"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { CURRENCY_FORMAT } from "~/src/modules/_core/constants/pricing"
import { LICENSE_TIER } from "~/src/modules/license/license.constants"

import { TIER_PRICES } from "~/src/data/license"

import { starCountQuery } from "~/src/lib/github"
import { REPOSITORY_FACTS } from "~/src/lib/repository-facts"

import { comparedPostsQuery } from "~/src/presentation/components/custom/blog/compared-posts"
import { landingNotesQuery } from "~/src/presentation/components/custom/landing-page/sections/notes-section"
import { ProofSection } from "~/src/presentation/components/custom/landing-page/sections/proof-section"

import english from "~/messages/en-US/pages.landing.json"
import proof from "~/messages/en-US/pages.landing.proof.json"
import { getRouter } from "~/src/router"

const fetchStarsMock = vi.hoisted(() => vi.fn<() => Promise<number>>())

vi.mock(import("~/src/lib/github"), async (importOriginal) => {
  const actual = await importOriginal()
  return { ...actual, starCountQuery: { ...actual.starCountQuery, queryFn: fetchStarsMock } }
})

vi.mock("virtual:content-indexes", () => ({ loadBlogIndex: () => Promise.resolve([]) }))

const createLandingRouter = () => {
  const router = getRouter()
  router.options.context.queryClient.setDefaultOptions({ queries: { retry: false } })
  router.update({
    context: router.options.context,
    history: createMemoryHistory({ initialEntries: ["/"] }),
  })
  return router
}

afterEach(() => {
  fetchStarsMock.mockReset()
})

describe("landing page star count during server rendering", () => {
  it("waits for the repository count alongside translations and includes it in the initial HTML", async () => {
    const response = Promise.withResolvers<number>()
    fetchStarsMock.mockReturnValue(response.promise)
    const router = createLandingRouter()
    const { queryClient } = router.options.context
    const loaded = vi.fn()

    const loading = router.load().then(loaded)

    await vi.waitFor(() => {
      expect(fetchStarsMock).toHaveBeenCalledOnce()
    })
    expect(loaded).not.toHaveBeenCalled()
    response.resolve(54_321)
    await loading

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <IntlProvider
          locale="en-US"
          messages={{ navigation: getTestMessages("en-US")["navigation"], pages: { landing: { ...english, proof } } }}
          timeZone="UTC"
        >
          <ProofSection />
        </IntlProvider>
      </QueryClientProvider>,
    )

    expect(queryClient.getQueryData(starCountQuery.queryKey)).toBe(54_321)
    expect(html).toContain("54,321")
    expect(html).not.toContain('data-slot="skeleton"')
    expect(fetchStarsMock).toHaveBeenCalledOnce()
  })

  it("keeps the landing route available if no verified count can be retrieved", async () => {
    fetchStarsMock.mockRejectedValue(new Error("GitHub unavailable"))
    const router = createLandingRouter()
    const { queryClient } = router.options.context

    await router.load()

    expect(fetchStarsMock).toHaveBeenCalledOnce()
    expect(router.state.matches.at(-1)?.status).toBe("success")
    expect(router.state.matches.at(-1)?.loaderData).toEqual({
      locale: "en-US",
      metadata: {
        ...english.metadata,
        description: english.metadata.description
          .replace("{price}", new Intl.NumberFormat("en-US", CURRENCY_FORMAT).format(TIER_PRICES[LICENSE_TIER.CORE]))
          .replace("{coverageThreshold, number}", String(REPOSITORY_FACTS.coverageThreshold))
          .replace("{languages, number}", String(REPOSITORY_FACTS.languages)),
      },
    })
    expect(queryClient.getQueryData(comparedPostsQuery("en-US").queryKey)).toStrictEqual([])
    expect(queryClient.getQueryData(landingNotesQuery("en-US").queryKey)).toStrictEqual({ latest: [], lead: undefined })
    expect(queryClient.getQueryData(starCountQuery.queryKey)).toBeUndefined()
  })
})
