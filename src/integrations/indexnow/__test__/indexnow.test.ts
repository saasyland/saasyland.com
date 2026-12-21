import { readFileSync } from "node:fs"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"
import * as zod from "zod"

import { changedPages, indexNowKeyLocation, readSitemapPages, submitToIndexNow } from "~/src/integrations/indexnow/indexnow"
import { INDEXNOW_ENDPOINT, INDEXNOW_KEY, INDEXNOW_KEY_FILE, INDEXNOW_MAX_URLS } from "~/src/integrations/indexnow/indexnow.constants"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"

const ORIGIN = "https://example.com"

const submissionSchema = zod.object({ host: zod.string(), key: zod.string(), keyLocation: zod.string(), urlList: zod.array(zod.string()) })
const HOST = "example.com"

const SITEMAP_INDEX = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap><loc>${ORIGIN}/sitemap-pages.xml</loc><lastmod>2026-12-11</lastmod></sitemap>
  <sitemap><loc>${ORIGIN}/sitemap-courses.xml</loc></sitemap>
</sitemapindex>`

const PAGES_SITEMAP = `<urlset>
  <url><loc>${ORIGIN}/</loc><lastmod>2026-12-10</lastmod></url>
  <url><loc>${ORIGIN}/blog?tag=a&amp;page=2</loc><lastmod>2026-12-09</lastmod></url>
  <url><lastmod>2026-12-08</lastmod></url>
</urlset>`

const COURSES_SITEMAP = `<urlset><url><loc>${ORIGIN}/courses</loc></url></urlset>`

afterEach(() => {
  vi.unstubAllGlobals()
})

const answers = (pages: Readonly<Record<string, string>>) =>
  vi.fn<(url: string) => Promise<Response>>((url) =>
    Promise.resolve(url in pages ? new Response(pages[url]) : new Response("", { status: HTTP_STATUS.NOT_FOUND })),
  )

describe("readSitemapPages", () => {
  it("reads every page of every sitemap in the index with its last modification date", async () => {
    const fetcher = answers({
      [`${ORIGIN}/sitemap-courses.xml`]: COURSES_SITEMAP,
      [`${ORIGIN}/sitemap-pages.xml`]: PAGES_SITEMAP,
      [`${ORIGIN}/sitemap.xml`]: SITEMAP_INDEX,
    })

    vi.stubGlobal("fetch", fetcher)

    await expect(readSitemapPages(ORIGIN)).resolves.toStrictEqual({
      [`${ORIGIN}/`]: "2026-12-10",
      [`${ORIGIN}/blog?tag=a&page=2`]: "2026-12-09",
      [`${ORIGIN}/courses`]: "",
    })
  })

  it("fails when a sitemap does not answer", async () => {
    const fetcher = answers({ [`${ORIGIN}/sitemap.xml`]: SITEMAP_INDEX })

    vi.stubGlobal("fetch", fetcher)

    await expect(readSitemapPages(ORIGIN)).rejects.toThrow(`${ORIGIN}/sitemap-pages.xml answered ${String(HTTP_STATUS.NOT_FOUND)}`)
  })
})

describe("changedPages", () => {
  it("lists the new pages, the pages with a new date and the removed pages, and leaves out the unchanged ones", () => {
    const before = { [`${ORIGIN}/changed`]: "2026-12-01", [`${ORIGIN}/removed`]: "2026-12-01", [`${ORIGIN}/same`]: "2026-12-01" }
    const after = { [`${ORIGIN}/changed`]: "2026-12-12", [`${ORIGIN}/new`]: "", [`${ORIGIN}/same`]: "2026-12-01" }

    expect(changedPages({ after, before })).toStrictEqual([`${ORIGIN}/changed`, `${ORIGIN}/new`, `${ORIGIN}/removed`])
  })

  it("lists every page when nothing was recorded before the deploy", () => {
    expect(changedPages({ after: { [`${ORIGIN}/`]: "2026-12-12" }, before: {} })).toStrictEqual([`${ORIGIN}/`])
  })
})

const keyServed = ({ key, status = HTTP_STATUS.OK }: { readonly key: string; readonly status?: number }) =>
  vi.fn<(url: string, init?: RequestInit) => Promise<Response>>((url, init) => {
    if (!init) {
      expect(url).toBe(indexNowKeyLocation(HOST))

      return Promise.resolve(new Response(`${key}\n`))
    }

    return Promise.resolve(new Response("", { status }))
  })

describe("submitToIndexNow", () => {
  it("posts the pages in batches the protocol accepts, with the key and its location", async () => {
    const fetcher = keyServed({ key: INDEXNOW_KEY, status: HTTP_STATUS.ACCEPTED })
    const urls = Array.from({ length: INDEXNOW_MAX_URLS + 1 }, (_, page) => `${ORIGIN}/${String(page)}`)

    vi.stubGlobal("fetch", fetcher)

    await expect(submitToIndexNow({ host: HOST, urls })).resolves.toBe(
      `Submitted ${String(urls.length)} changed pages of ${HOST} to IndexNow.`,
    )

    const posts = fetcher.mock.calls.filter(([, init]) => Boolean(init))

    expect(posts.map(([url]) => url)).toStrictEqual([INDEXNOW_ENDPOINT, INDEXNOW_ENDPOINT])
    expect(posts.map(([, init]) => submissionSchema.parse(JSON.parse(zod.string().parse(init?.body))))).toStrictEqual([
      { host: HOST, key: INDEXNOW_KEY, keyLocation: indexNowKeyLocation(HOST), urlList: urls.slice(0, INDEXNOW_MAX_URLS) },
      { host: HOST, key: INDEXNOW_KEY, keyLocation: indexNowKeyLocation(HOST), urlList: urls.slice(INDEXNOW_MAX_URLS) },
    ])
  })

  it("submits nothing while the site does not serve the key", async () => {
    const fetcher = keyServed({ key: "another-key" })

    vi.stubGlobal("fetch", fetcher)

    await expect(submitToIndexNow({ host: HOST, urls: [`${ORIGIN}/`] })).rejects.toThrow("does not hold the IndexNow key")
    expect(fetcher).toHaveBeenCalledOnce()
  })

  it("fails when IndexNow refuses the pages", async () => {
    const fetcher = keyServed({ key: INDEXNOW_KEY, status: HTTP_STATUS.TOO_MANY_REQUESTS })

    vi.stubGlobal("fetch", fetcher)

    await expect(submitToIndexNow({ host: HOST, urls: [`${ORIGIN}/`] })).rejects.toThrow(
      `IndexNow refused 1 URLs: ${String(HTTP_STATUS.TOO_MANY_REQUESTS)}`,
    )
  })

  it("is the key that the site's key file holds", () => {
    expect(readFileSync(`public/${INDEXNOW_KEY_FILE}`, "utf8").trim()).toBe(INDEXNOW_KEY)
  })
})
