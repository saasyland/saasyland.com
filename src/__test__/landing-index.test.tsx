import { renderToString } from "react-dom/server"

import { QueryClientProvider } from "@tanstack/react-query"
import { createMemoryHistory } from "@tanstack/react-router"
import { IntlProvider } from "use-intl"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { leafRouteMatch } from "~/src/platform/testing/lib/route-match"

import { starCountQuery } from "~/src/integrations/github/github.star-query"
import { formattedText, getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"

import { STAR_COUNT_SLOT } from "~/src/data/repository-stars"

import { comparedPostsQuery } from "~/src/lib/compared-posts"
import { landingNotesQuery } from "~/src/lib/landing-notes"

import { ProofSection } from "~/src/presentation/components/custom/landing-page/sections/proof-section"

import english from "~/messages/en-US/pages.landing.json"
import proof from "~/messages/en-US/pages.landing.proof.json"
import { getRouter } from "~/src/router"

const fetchStarsMock = vi.hoisted(() => vi.fn<() => Promise<number>>())

vi.mock(import("~/src/integrations/github/github.star-query"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, starCountQuery: { ...actual.starCountQuery, queryFn: fetchStarsMock } }
})

vi.mock(import("virtual:content-indexes"), () => ({ loadBlogIndex: () => Promise.resolve([]) }))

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
  it("renders an empty star slot for the edge to fill and asks GitHub nothing while the page renders", async () => {
    const router = createLandingRouter()
    const { queryClient } = router.options.context

    await router.load()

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

    expect(html).toContain(`${STAR_COUNT_SLOT}=""`)
    expect(html).not.toMatch(new RegExp(`${STAR_COUNT_SLOT}=""[^>]*>[^<]`, "u"))
    expect(fetchStarsMock).not.toHaveBeenCalled()
  })

  it("loads the landing route without the star count", async () => {
    const router = createLandingRouter()
    const { queryClient } = router.options.context

    await router.load()

    expect(fetchStarsMock).not.toHaveBeenCalled()
    expect(leafRouteMatch(router)?.status).toBe("success")
    expect(leafRouteMatch(router)?.loaderData).toStrictEqual({
      locale: "en-US",
      metadata: {
        ...english.metadata,
        description: formattedText({
          message: english.metadata.description,
          values: { coverageThreshold: REPOSITORY_FACTS.coverageThreshold, languages: REPOSITORY_FACTS.languages },
        }),
      },
    })
    expect(queryClient.getQueryData(comparedPostsQuery("en-US").queryKey)).toStrictEqual([])
    expect(queryClient.getQueryData(landingNotesQuery("en-US").queryKey)).toStrictEqual({ latest: [], lead: undefined })
    expect(queryClient.getQueryData(starCountQuery.queryKey)).toBeUndefined()
  })
})
