import "@tanstack/react-start/server-only"

import { env } from "cloudflare:workers"

import { HTTP } from "~/src/modules/_core/constants/http"
import { SEO } from "~/src/modules/_core/constants/seo"
import { coursePagesModified } from "~/src/modules/course/course.delivery"

import { emptyResponse } from "~/src/lib/http/http"
import { buildSitemapIndex, newestModified } from "~/src/lib/seo/sitemap"

import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const LASTMOD = /(?<=<lastmod>)[^<]+/gu

const pagesModified = async (request: Request): Promise<string | undefined> => {
  const sitemap = await env.ASSETS.fetch(new URL(ROUTES.SITEMAPS.PAGES, request.url))
  const xml = sitemap.ok ? await sitemap.text() : ""

  return newestModified((xml.match(LASTMOD) ?? []).map((modified) => ({ modified })))
}

const SITEMAPS: readonly {
  readonly modified: (request: Request) => Promise<string | undefined>
  readonly path: string
}[] = [
  { modified: pagesModified, path: ROUTES.SITEMAPS.PAGES },
  { modified: coursePagesModified, path: ROUTES.SITEMAPS.COURSES },
]

export const serveSitemapIndex = async ({ request }: { readonly request: Request }): Promise<Response> => {
  const headers = { [HTTP.HEADER.CACHE_CONTROL]: HTTP.CACHE_CONTROL.HOURLY, "Content-Type": SEO.SITEMAP_CONTENT_TYPE }
  if (request.method === HTTP.METHOD.HEAD) {
    return emptyResponse({ headers, status: HTTP.STATUS.OK })
  }

  const sitemaps = await Promise.all(
    SITEMAPS.map(async ({ modified, path }) => ({ location: `${APP_URL}${path}`, modified: await modified(request) })),
  )

  return new Response(buildSitemapIndex(sitemaps), { headers })
}
