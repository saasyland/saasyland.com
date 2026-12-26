import * as zod from "zod"

import {
  INDEXNOW_ENDPOINT,
  INDEXNOW_KEY,
  INDEXNOW_KEY_FILE,
  INDEXNOW_MAX_URLS,
  SITEMAP_ENTRY,
} from "~/src/integrations/indexnow/indexnow.constants"

import { CONTENT_TYPE, HTTP_METHOD } from "~/src/modules/_core/constants/api"

import { unescapeXml } from "~/src/lib/seo/sitemap"

import { ROUTES } from "~/src/routes"

export type SitemapPages = Readonly<Record<string, string>>

const sitemapEntrySchema = zod.object({ location: zod.string().transform(unescapeXml), modified: zod.string().default("") })

const download = async (url: string): Promise<string> => {
  const response = await fetch(url)

  if (response.ok) {
    return response.text()
  }

  throw new Error(`${url} answered ${response.status}`)
}

const readSitemap = async (url: string) => {
  const sitemap = await download(url)

  return Array.from(sitemap.matchAll(SITEMAP_ENTRY), ({ groups }) => sitemapEntrySchema.parse(groups))
}

export const readSitemapPages = async (origin: string): Promise<SitemapPages> => {
  const sitemaps = await readSitemap(`${origin}${ROUTES.SITEMAPS.INDEX}`)
  const pages = await Promise.all(sitemaps.map(({ location }) => readSitemap(location)))

  return Object.fromEntries(pages.flat().map(({ location, modified }) => [location, modified]))
}

export const changedPages = ({ after, before }: { readonly after: SitemapPages; readonly before: SitemapPages }): string[] =>
  Object.keys({ ...after, ...before }).filter((url) => after[url] !== before[url])

const requireServedKey = async (keyLocation: string): Promise<void> => {
  const servedKey = await download(keyLocation)

  if (servedKey.trim() === INDEXNOW_KEY) {
    return
  }

  throw new Error(`${keyLocation} does not hold the IndexNow key`)
}

export const submitToIndexNow = async ({ host, urls }: { readonly host: string; readonly urls: readonly string[] }): Promise<void> => {
  const keyLocation = `https://${host}/${INDEXNOW_KEY_FILE}`
  await requireServedKey(keyLocation)

  const submissions = Map.groupBy(urls, (_, index) => Math.floor(index / INDEXNOW_MAX_URLS))

  await Promise.all(
    submissions.values().map(async (urlList) => {
      const response = await fetch(INDEXNOW_ENDPOINT, {
        body: JSON.stringify({ host, key: INDEXNOW_KEY, keyLocation, urlList }),
        headers: { "content-type": CONTENT_TYPE.JSON },
        method: HTTP_METHOD.POST,
      })

      if (response.ok) {
        return
      }

      throw new Error(`IndexNow refused ${urlList.length} URLs: ${response.status}`)
    }),
  )
}
