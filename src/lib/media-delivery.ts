import "@tanstack/react-start/server-only"

import { env, waitUntil } from "cloudflare:workers"

import { MEDIA_PATH_PREFIX } from "~/src/platform/static-files"

import { CACHE_CONTROL, HTTP_METHOD, HTTP_STATUS } from "~/src/modules/_core/constants/api"

import { type FileFormat, formatOfFile } from "~/src/lib/file-format"
import { isReadRequest } from "~/src/lib/http"
import { emptyResponse, methodNotAllowed, objectHeaders, serveObject } from "~/src/lib/media-response"

interface StoredImage {
  readonly cacheName: string
  readonly contentType: string
  readonly key: string
  readonly method: string
}

const serveImage = ({ contentType, key, method }: StoredImage): Promise<Response> =>
  serveObject({
    bucket: env.MEDIA,
    headers: (object) => objectHeaders({ object, objectHeaders: { cacheControl: CACHE_CONTROL.IMMUTABLE, contentType } }),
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

export const serveStoredImage = ({
  cacheName,
  formats,
  pattern,
  request,
}: {
  readonly cacheName: string
  readonly formats: readonly FileFormat[]
  readonly pattern: URLPattern
  readonly request: Request
}): Promise<Response> => {
  if (!isReadRequest(request)) {
    return Promise.resolve(methodNotAllowed())
  }

  const url = new URL(request.url)
  const key = url.pathname.slice(MEDIA_PATH_PREFIX.length + 1)

  const format = formatOfFile({ formats, name: key })
  if (!format || !pattern.test(url)) {
    return Promise.resolve(emptyResponse({ status: HTTP_STATUS.NOT_FOUND }))
  }

  const image = { cacheName, contentType: format.contentType, key, method: request.method }

  return request.method === HTTP_METHOD.HEAD ? serveImage(image) : serveCachedImage({ image, url })
}
