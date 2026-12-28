import { readFileSync } from "node:fs"
import { describe, expect, it, vi } from "vite-plus/test"

import { changedPages, readSitemapPages, submitToIndexNow } from "~/src/integrations/indexnow/indexnow"
import { INDEXNOW } from "~/src/integrations/indexnow/indexnow.constants"

import { HTTP } from "~/src/modules/_core/constants/http"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

const ORIGIN = "https://example.com"

const HOST = "example.com"
const KEY_LOCATION = `${ORIGIN}/${INDEXNOW.KEY_FILE}`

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

const answers = (pages: Readonly<Record<string, string>>) =>
  vi.fn<(url: string) => Promise<Response>>((url) =>
    Promise.resolve(url in pages ? new Response(pages[url]) : new Response("", { status: HTTP.STATUS.NOT_FOUND })),
  )

describe(readSitemapPages, () => {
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

    await expect(readSitemapPages(ORIGIN)).rejects.toThrow(`${ORIGIN}/sitemap-pages.xml answered ${HTTP.STATUS.NOT_FOUND}`)
  })
})

describe(changedPages, () => {
  it("lists the new pages, the pages with a new date and the removed pages, and leaves out the unchanged ones", () => {
    const before = { [`${ORIGIN}/changed`]: "2026-12-01", [`${ORIGIN}/removed`]: "2026-12-01", [`${ORIGIN}/same`]: "2026-12-01" }
    const after = { [`${ORIGIN}/changed`]: "2026-12-12", [`${ORIGIN}/new`]: "", [`${ORIGIN}/same`]: "2026-12-01" }

    expect(changedPages({ after, before })).toStrictEqual([`${ORIGIN}/changed`, `${ORIGIN}/new`, `${ORIGIN}/removed`])
  })

  it("lists every page when nothing was recorded before the deploy", () => {
    expect(changedPages({ after: { [`${ORIGIN}/`]: "2026-12-12" }, before: {} })).toStrictEqual([`${ORIGIN}/`])
  })
})

const keyServed = ({ key, status = HTTP.STATUS.OK }: { readonly key: string; readonly status?: number }) =>
  vi.fn<(url: string, init?: RequestInit) => Promise<Response>>((url, init) => {
    if (init) {
      return Promise.resolve(new Response("", { status }))
    }

    expect(url).toBe(KEY_LOCATION)

    return Promise.resolve(new Response(`${key}\n`))
  })

describe(submitToIndexNow, () => {
  it("posts the pages in batches the protocol accepts, with the key and its location", async () => {
    const fetcher = keyServed({ key: INDEXNOW.KEY, status: HTTP.STATUS.ACCEPTED })
    const urls = Array.from({ length: INDEXNOW.MAX_URLS + 1 }, (_, page) => `${ORIGIN}/${page}`)

    vi.stubGlobal("fetch", fetcher)

    await submitToIndexNow({ host: HOST, urls })

    const posts = fetcher.mock.calls.filter(([, init]) => Boolean(init))

    expect(posts.map(([url]) => url)).toStrictEqual([INDEXNOW.ENDPOINT, INDEXNOW.ENDPOINT])
    expect(
      posts.map(([, init]) => testingZodSchemas.indexNowSubmission.parse(JSON.parse(testingZodSchemas.text.parse(init?.body)))),
    ).toStrictEqual([
      { host: HOST, key: INDEXNOW.KEY, keyLocation: KEY_LOCATION, urlList: urls.slice(0, INDEXNOW.MAX_URLS) },
      { host: HOST, key: INDEXNOW.KEY, keyLocation: KEY_LOCATION, urlList: urls.slice(INDEXNOW.MAX_URLS) },
    ])
  })

  it("submits nothing while the site does not serve the key", async () => {
    const fetcher = keyServed({ key: "another-key" })

    vi.stubGlobal("fetch", fetcher)

    await expect(submitToIndexNow({ host: HOST, urls: [`${ORIGIN}/`] })).rejects.toThrow("does not hold the IndexNow key")
    expect(fetcher).toHaveBeenCalledOnce()
  })

  it("fails when IndexNow refuses the pages", async () => {
    const fetcher = keyServed({ key: INDEXNOW.KEY, status: HTTP.STATUS.TOO_MANY_REQUESTS })

    vi.stubGlobal("fetch", fetcher)

    await expect(submitToIndexNow({ host: HOST, urls: [`${ORIGIN}/`] })).rejects.toThrow(
      `IndexNow refused 1 URLs: ${HTTP.STATUS.TOO_MANY_REQUESTS}`,
    )
  })

  it("is the key that the site's key file holds", () => {
    expect(readFileSync(`public/${INDEXNOW.KEY_FILE}`, "utf8").trim()).toBe(INDEXNOW.KEY)
  })
})
