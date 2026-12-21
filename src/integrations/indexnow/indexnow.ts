import * as zod from "zod"

import { INDEXNOW_ENDPOINT, INDEXNOW_KEY, INDEXNOW_KEY_FILE, INDEXNOW_MAX_URLS } from "~/src/integrations/indexnow/indexnow.constants"

import { HTTP_METHOD, HTTP_STATUS } from "~/src/modules/_core/constants/api"

const LOCATION = /<loc>(?<location>[^<]+)<\/loc>/u
const LOCATIONS = /<loc>[^<]+<\/loc>/gu
const URL_ENTRIES = /<url>[\s\S]*?<\/url>/gu
const LAST_MODIFIED = /<lastmod>(?<modified>[^<]+)<\/lastmod>/u
const NOT_MODIFIED = ""
const ACCEPTED_STATUSES = new Set<number>([HTTP_STATUS.OK, HTTP_STATUS.ACCEPTED])

export const sitemapPagesSchema = zod.record(zod.string(), zod.string())

export type SitemapPages = zod.infer<typeof sitemapPagesSchema>

const unescapeXml = (value: string): string =>
  value.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&apos;", "'").replaceAll("&amp;", "&")

const pageEntries = (sitemap: string): [string, string][] =>
  [...sitemap.matchAll(URL_ENTRIES)].flatMap(([entry]) => {
    const location = LOCATION.exec(entry)?.groups?.["location"] ?? ""

    return location.length > 0 ? [[unescapeXml(location), LAST_MODIFIED.exec(entry)?.groups?.["modified"] ?? NOT_MODIFIED]] : []
  })

const text = async (url: string): Promise<string> => {
  const response = await fetch(url)

  if (!response.ok) {
    throw new Error(`${url} answered ${String(response.status)}`)
  }

  return response.text()
}

export const readSitemapPages = async (origin: string): Promise<SitemapPages> => {
  const index = await text(`${origin}/sitemap.xml`)
  const sitemaps = [...index.matchAll(LOCATIONS)].map(([tag]) => unescapeXml(tag.replace(LOCATION, "$<location>")))
  const pages = await Promise.all(sitemaps.map(async (sitemap) => pageEntries(await text(sitemap))))

  return Object.fromEntries(pages.flat())
}

export const changedPages = ({ after, before }: { readonly after: SitemapPages; readonly before: SitemapPages }): string[] => [
  ...Object.entries(after)
    .filter(([url, modified]) => before[url] !== modified)
    .map(([url]) => url),
  ...Object.keys(before).filter((url) => !Object.hasOwn(after, url)),
]

export const indexNowKeyLocation = (host: string): string => `https://${host}/${INDEXNOW_KEY_FILE}`

export const submitToIndexNow = async ({ host, urls }: { readonly host: string; readonly urls: readonly string[] }): Promise<string> => {
  const keyLocation = indexNowKeyLocation(host)

  const servedKey = await text(keyLocation)

  if (servedKey.trim() !== INDEXNOW_KEY) {
    throw new Error(`${keyLocation} does not hold the IndexNow key`)
  }

  const batches = Array.from({ length: Math.ceil(urls.length / INDEXNOW_MAX_URLS) }, (_, batch) =>
    urls.slice(batch * INDEXNOW_MAX_URLS, (batch + 1) * INDEXNOW_MAX_URLS),
  )

  await Promise.all(
    batches.map(async (urlList) => {
      const response = await fetch(INDEXNOW_ENDPOINT, {
        body: JSON.stringify({ host, key: INDEXNOW_KEY, keyLocation, urlList }),
        headers: { "content-type": "application/json; charset=utf-8" },
        method: HTTP_METHOD.POST,
      })

      if (!ACCEPTED_STATUSES.has(response.status)) {
        throw new Error(`IndexNow refused ${String(urlList.length)} URLs: ${String(response.status)} ${await response.text()}`)
      }
    }),
  )

  return `Submitted ${String(urls.length)} changed pages of ${host} to IndexNow.`
}
