import { createMemoryHistory, rootRouteId } from "@tanstack/react-router"
import { getRequest } from "@tanstack/react-start/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { leafRouteMatch } from "~/src/platform/testing/lib/route-match"
import { loadLocaleMessages } from "~/src/platform/translations/i18n-messages"

import { formattedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"
import { ROBOTS } from "~/src/modules/_core/constants/seo"

import { Route as SiteRoute } from "~/src/routes/_site"
import { Route as MarketingRoute } from "~/src/routes/_site._marketing"
import { Route as NotFoundRoute } from "~/src/routes/_site._marketing.$"

import pagesLandingMessages from "~/messages/en-US/pages.landing.json"
import { getRouter } from "~/src/router"

vi.mock(import("virtual:content-indexes"), () => ({ loadBlogIndex: vi.fn<() => Promise<never[]>>(() => Promise.resolve([])) }))

const createRouterAt = (path: string) => {
  vi.mocked(getRequest).mockReturnValue(new Request(`http://127.0.0.1:3000${path}`))
  const router = getRouter()
  router.options.context.queryClient.setDefaultOptions({ queries: { retry: false } })
  router.update({ context: router.options.context, history: createMemoryHistory({ initialEntries: [path] }) })

  return router
}

const load = async (path: string) => {
  const router = createRouterAt(path)
  await router.load()

  return router
}

describe("landing loader", () => {
  it("describes the page without a price, which only the Worker knows", async () => {
    const router = await load("/")

    expect(loadLocaleMessages({ locale: I18N.DEFAULT_LOCALE })).toHaveProperty(
      ["pages", "landing", "metadata", "description"],
      expect.not.stringContaining("{price}"),
    )
    expect(leafRouteMatch(router)?.loaderData).toMatchObject({
      metadata: {
        description: formattedText({
          message: pagesLandingMessages.metadata.description,
          values: { coverageThreshold: REPOSITORY_FACTS.coverageThreshold, languages: REPOSITORY_FACTS.languages },
        }),
        title: pagesLandingMessages.metadata.title,
      },
    })
  })
})

describe("unknown paths", () => {
  it.each(["/nope", "/pl-PL/a/b/c", "/auth/nope", "/admin/nope"])(
    "answers the unknown path %s from the site's not-found route",
    async (path) => {
      const router = await load(path)
      const notFoundMatch = leafRouteMatch(router)

      expect(router.state.matches.map(({ routeId }) => routeId)).toStrictEqual([
        rootRouteId,
        SiteRoute.id,
        MarketingRoute.id,
        NotFoundRoute.id,
      ])
      expect(notFoundMatch?.status).toBe("notFound")
      expect(notFoundMatch?.meta).toContainEqual({ content: ROBOTS.NOINDEX, name: "robots" })
    },
  )
})
