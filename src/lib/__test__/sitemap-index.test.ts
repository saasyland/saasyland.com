import { env } from "cloudflare:workers"

import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { CACHE_CONTROL, HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { SITEMAP_CONTENT_TYPE } from "~/src/modules/_core/constants/seo"

import { serveSitemapIndex } from "~/src/lib/sitemap-index"

import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const coursePagesModified = vi.hoisted(() => vi.fn<() => Promise<{ readonly modified: string } | undefined>>())

vi.mock("~/src/modules/course/course.delivery", () => ({ coursePagesModified }))

const ORIGIN = "https://localhost"

const SITEMAP_ENTRY = /<sitemap>\s*<loc>(?<location>[^<]+)<\/loc>(?:\s*<lastmod>(?<lastmod>[^<]+)<\/lastmod>)?/gu

const PAGES_SITEMAP = ["2026-11-02", "2026-12-06", "2026-10-30"]
  .map((day) => `  <url>\n    <loc>${APP_URL}/${day}</loc>\n    <lastmod>${day}</lastmod>\n  </url>`)
  .join("\n")

const requestIndex = ({
  init,
  path = ROUTES.SITEMAPS.INDEX,
}: { readonly init?: RequestInit; readonly path?: string } = {}): Promise<Response> =>
  serveSitemapIndex(new Request(`${ORIGIN}${path}`, init))

const readIndex = async (): Promise<Record<string, string | undefined>> => {
  const response = await requestIndex()
  const xml = await response.text()

  return Object.fromEntries(
    Array.from(xml.matchAll(SITEMAP_ENTRY), ({ groups }): [string, string | undefined] => [
      groups?.["location"] ?? "",
      groups?.["lastmod"],
    ]),
  )
}

afterEach(() => {
  vi.restoreAllMocks()
  coursePagesModified.mockReset()
})

describe("serveSitemapIndex", () => {
  it("dates the pages' sitemap by its newest page and the course sitemap by the newest change to a course", async () => {
    const assets = vi.spyOn(env.ASSETS, "fetch").mockResolvedValue(new Response(PAGES_SITEMAP))
    coursePagesModified.mockResolvedValue({ modified: "2026-12-07T09:30:00.000Z" })

    expect(await readIndex()).toStrictEqual({
      [`${APP_URL}${ROUTES.SITEMAPS.COURSES}`]: "2026-12-07",
      [`${APP_URL}${ROUTES.SITEMAPS.PAGES}`]: "2026-12-06",
    })
    expect(assets).toHaveBeenCalledWith(new URL(`${ORIGIN}${ROUTES.SITEMAPS.PAGES}`))
  })

  it("names each sitemap without a date it cannot read, as before a build or while no course is published", async () => {
    coursePagesModified.mockResolvedValue(undefined)

    expect(await readIndex()).toStrictEqual({
      [`${APP_URL}${ROUTES.SITEMAPS.COURSES}`]: undefined,
      [`${APP_URL}${ROUTES.SITEMAPS.PAGES}`]: undefined,
    })
  })

  it("answers as XML that may be cached for an hour, and HEAD with the headers alone", async () => {
    coursePagesModified.mockResolvedValue(undefined)
    const [get, head] = await Promise.all([requestIndex(), requestIndex({ init: { method: "HEAD" } })])

    for (const response of [get, head]) {
      expect(response.status).toBe(HTTP_STATUS.OK)
      expect(response.headers.get("content-type")).toBe(SITEMAP_CONTENT_TYPE)
      expect(response.headers.get("cache-control")).toBe(CACHE_CONTROL.HOURLY)
    }

    expect(await head.text()).toBe("")
  })

  it("allows only GET and HEAD and knows no other path", async () => {
    const [post, other] = await Promise.all([
      requestIndex({ init: { method: "POST" } }),
      requestIndex({ path: `${ROUTES.SITEMAPS.INDEX}.gz` }),
    ])

    expect([post.status, other.status]).toStrictEqual([HTTP_STATUS.METHOD_NOT_ALLOWED, HTTP_STATUS.NOT_FOUND])
  })
})
