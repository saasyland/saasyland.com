import { describe, expect, it, vi } from "vite-plus/test"

import { starCountQuery } from "~/src/integrations/github/github.star-query"
import { testTranslator } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"
import { SEO } from "~/src/modules/_core/constants/seo"

import { Route as NotFoundRoute } from "~/src/routes/_site._marketing.$"

import { buildTitle } from "~/src/lib/seo/seo"
import { leafMatch, openPage } from "~/src/lib/testing/lib/page"

import { ROUTES } from "~/src/routes"

vi.mock(import("virtual:content-indexes"), () => ({ loadBlogIndex: () => Promise.resolve([]) }))

const PAGES = [
  { namespace: NAMESPACES.PAGES.LEGAL.AFFILIATES, path: ROUTES.AFFILIATES },
  { namespace: NAMESPACES.PAGES.BLOG, path: ROUTES.BLOG.INDEX },
  { namespace: NAMESPACES.PAGES.COURSES.INDEX, path: ROUTES.COURSES.INDEX },
  { namespace: NAMESPACES.PAGES.FEATURES, path: ROUTES.FEATURES },
  { namespace: NAMESPACES.PAGES.LANDING.INDEX, path: ROUTES.HOME },
  { namespace: NAMESPACES.PAGES.LEGAL.LICENCE, path: ROUTES.LICENCE },
  { namespace: NAMESPACES.PAGES.NEWSLETTER.CONFIRM, path: ROUTES.NEWSLETTER.CONFIRM },
  { namespace: NAMESPACES.PAGES.NEWSLETTER.UNSUBSCRIBE, path: ROUTES.NEWSLETTER.UNSUBSCRIBE },
  { namespace: NAMESPACES.PAGES.OPEN_SOURCE, path: ROUTES.OPEN_SOURCE },
  { namespace: NAMESPACES.PAGES.LEGAL.PRIVACY, path: ROUTES.PRIVACY },
  { namespace: NAMESPACES.PAGES.LEGAL.REFUNDS, path: ROUTES.REFUNDS },
  { namespace: NAMESPACES.PAGES.TANSTACK_START, path: ROUTES.TANSTACK_START },
  { namespace: NAMESPACES.PAGES.LEGAL.TERMS, path: ROUTES.TERMS },
  { namespace: NAMESPACES.PAGES.WITHDRAWAL, path: ROUTES.WITHDRAWAL },
]

describe.each(I18N.SUPPORTED_LOCALES)("the public pages in %s", (locale) => {
  it.each(PAGES)("opens $path with its title and description for search engines", async ({ namespace, path }) => {
    const router = await openPage({ locale, path })
    const page = leafMatch(router)
    const t = testTranslator({ locale, namespace })

    expect(page.status).toBe("success")
    expect(page.meta).toContainEqual({ title: buildTitle({ locale, title: t("metadata.title") }) })
    expect(page.meta).toContainEqual({ content: t("metadata.description", REPOSITORY_FACTS), name: "description" })
  })
})

describe("the public pages on the server", () => {
  it("opens the open-source page without asking GitHub, because the edge writes the star count into its HTML", async () => {
    const router = await openPage({ path: ROUTES.OPEN_SOURCE })

    expect(router.options.context.queryClient.getQueryState(starCountQuery.queryKey)).toBeUndefined()
  })

  it.each(["/nope", "/pl-PL/a/b/c", "/auth/nope", "/admin/nope"])(
    "answers the unknown path %s from the site's not-found route, kept out of search results",
    async (path) => {
      const router = await openPage({ path })
      const page = leafMatch(router)

      expect(page.routeId).toBe(NotFoundRoute.id)
      expect(page.status).toBe("notFound")
      expect(page.meta).toContainEqual({ content: SEO.ROBOTS.NOINDEX, name: "robots" })
    },
  )
})
