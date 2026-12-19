import "@tanstack/react-start/server-only"

import { env } from "cloudflare:workers"

import { CACHE_CONTROL, CACHE_CONTROL_HEADER, HTTP_METHOD, HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { SITEMAP_CONTENT_TYPE } from "~/src/modules/_core/constants/seo"

import { isReadRequest } from "~/src/lib/http"
import { emptyResponse, methodNotAllowed } from "~/src/lib/media-response"
import { type SitemapReference, buildSitemapIndex, newestModified } from "~/src/lib/sitemap"

import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

interface IndexedSitemap {
  readonly modified: (request: Request) => Promise<ReturnType<typeof newestModified>>
  readonly path: string
}

const LASTMOD = /(?<=<lastmod>)[^<]+/gu

const pagesModified = async (request: Request) => {
  const sitemap = await env.ASSETS.fetch(new URL(ROUTES.SITEMAPS.PAGES, request.url))
  const xml = sitemap.ok ? await sitemap.text() : ""

  return newestModified((xml.match(LASTMOD) ?? []).map((modified) => ({ modified })))
}

const SITEMAPS: readonly IndexedSitemap[] = [
  { modified: pagesModified, path: ROUTES.SITEMAPS.PAGES },
  {
    modified: async () => {
      const { coursePagesModified } = await import("~/src/modules/course/course.delivery")

      return coursePagesModified()
    },

    path: ROUTES.SITEMAPS.COURSES,
  },
]

const sitemapReference = async ({
  request,
  sitemap: { modified, path },
}: {
  readonly request: Request
  readonly sitemap: IndexedSitemap
}): Promise<SitemapReference> => ({ location: `${APP_URL}${path}`, ...(await modified(request)) })

export const serveSitemapIndex = async (request: Request): Promise<Response> => {
  if (!isReadRequest(request)) {
    return methodNotAllowed()
  }

  if (new URL(request.url).pathname !== ROUTES.SITEMAPS.INDEX) {
    return emptyResponse({ status: HTTP_STATUS.NOT_FOUND })
  }

  const headers = { [CACHE_CONTROL_HEADER]: CACHE_CONTROL.HOURLY, "Content-Type": SITEMAP_CONTENT_TYPE }
  if (request.method === HTTP_METHOD.HEAD) {
    return emptyResponse({ headers, status: HTTP_STATUS.OK })
  }

  const sitemaps = await Promise.all(SITEMAPS.map((sitemap) => sitemapReference({ request, sitemap })))

  return new Response(buildSitemapIndex(sitemaps), { headers })
}
