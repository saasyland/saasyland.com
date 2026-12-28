import { INDEXNOW } from "~/src/integrations/indexnow/indexnow.constants"
import type { Indexnow } from "~/src/integrations/indexnow/indexnow.types"
import { indexnowZodSchemas } from "~/src/integrations/indexnow/indexnow.zod"

import { HTTP } from "~/src/modules/_core/constants/http"

import { ROUTES } from "~/src/routes"

const download = async (url: string): Promise<string> => {
  const response = await fetch(url)

  if (response.ok) {
    return response.text()
  }

  throw new Error(`${url} answered ${response.status}`)
}

const readSitemap = async (url: string) => {
  const sitemap = await download(url)

  return Array.from(sitemap.matchAll(INDEXNOW.SITEMAP_ENTRY), ({ groups }) => indexnowZodSchemas.sitemapEntry.parse(groups))
}

export const readSitemapPages = async (origin: string): Promise<Indexnow["sitemapPages"]> => {
  const sitemaps = await readSitemap(`${origin}${ROUTES.SITEMAPS.INDEX}`)
  const pages = await Promise.all(sitemaps.map(({ location }) => readSitemap(location)))

  return Object.fromEntries(pages.flat().map(({ location, modified }) => [location, modified]))
}

export const changedPages = ({
  after,
  before,
}: {
  readonly after: Indexnow["sitemapPages"]
  readonly before: Indexnow["sitemapPages"]
}): string[] => Object.keys({ ...after, ...before }).filter((url) => after[url] !== before[url])

const requireServedKey = async (keyLocation: string): Promise<void> => {
  const servedKey = await download(keyLocation)

  if (servedKey.trim() === INDEXNOW.KEY) {
    return
  }

  throw new Error(`${keyLocation} does not hold the IndexNow key`)
}

export const submitToIndexNow = async ({ host, urls }: { readonly host: string; readonly urls: readonly string[] }): Promise<void> => {
  const keyLocation = `https://${host}/${INDEXNOW.KEY_FILE}`
  await requireServedKey(keyLocation)

  const submissions = Map.groupBy(urls, (_, index) => Math.floor(index / INDEXNOW.MAX_URLS))

  await Promise.all(
    submissions.values().map(async (urlList) => {
      const response = await fetch(INDEXNOW.ENDPOINT, {
        body: JSON.stringify({ host, key: INDEXNOW.KEY, keyLocation, urlList }),
        headers: { "content-type": HTTP.CONTENT_TYPE.JSON },
        method: HTTP.METHOD.POST,
      })

      if (response.ok) {
        return
      }

      throw new Error(`IndexNow refused ${urlList.length} URLs: ${response.status}`)
    }),
  )
}
