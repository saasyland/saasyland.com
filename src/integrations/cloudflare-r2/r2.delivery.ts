import "@tanstack/react-start/server-only"

import { env, waitUntil } from "cloudflare:workers"

import { HTTP } from "~/src/modules/_core/constants/http"
import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"
import type { FileFormat } from "~/src/modules/_core/types/file-format"

import { formatOfFile } from "~/src/lib/files/file-format"
import { emptyResponse } from "~/src/lib/http/http"
import { objectHeaders, serveObject } from "~/src/lib/http/media-response"

interface StoredImage {
  readonly cacheName: string
  readonly contentType: string
  readonly key: string
  readonly method: string
}

const serveImage = ({ contentType, key, method }: StoredImage): Promise<Response> =>
  serveObject({
    bucket: env.MEDIA,
    headers: (object) => objectHeaders({ object, objectHeaders: { cacheControl: HTTP.CACHE_CONTROL.IMMUTABLE, contentType } }),
    key,
    method,
  })

const serveCachedImage = async ({ image, url }: { readonly image: StoredImage; readonly url: URL }): Promise<Response> => {
  const cache = await caches.open(image.cacheName)
  const cacheKey = new Request(url)

  const cached = await cache.match(cacheKey)
  if (cached) {
    return cached
  }

  const response = await serveImage(image)
  if (response.ok) {
    waitUntil(cache.put(cacheKey, response.clone()))
  }

  return response
}

export const serveStoredImage = async ({
  cacheName,
  formats,
  pattern,
  request,
}: {
  readonly cacheName: string
  readonly formats: readonly FileFormat["format"][]
  readonly pattern: URLPattern
  readonly request: Request
}): Promise<Response> => {
  const url = new URL(request.url)
  const key = url.pathname.slice(STATIC_FILES.PATH_PREFIX.MEDIA.length + 1)

  const format = formatOfFile({ formats, name: key })
  if (format && pattern.test(url)) {
    const image = { cacheName, contentType: format.contentType, key, method: request.method }

    return request.method === HTTP.METHOD.HEAD ? serveImage(image) : serveCachedImage({ image, url })
  }

  return emptyResponse({ status: HTTP.STATUS.NOT_FOUND })
}
