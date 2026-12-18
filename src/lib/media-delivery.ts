import "@tanstack/react-start/server-only"

import { env, waitUntil } from "cloudflare:workers"

import { IMMUTABLE_CACHE_CONTROL, MEDIA_PATH_PREFIX } from "~/src/platform/static-files"

import { HTTP_METHOD, HTTP_STATUS } from "~/src/modules/_core/constants/api"

import { isReadRequest } from "~/src/lib/http"
import { emptyResponse, methodNotAllowed, objectHeaders, serveObject } from "~/src/lib/media-response"

interface StoredImage {
  readonly cacheName: string
  readonly contentType: string
  readonly key: string
  readonly method: string
}

export interface StoredImageRoute {
  readonly cacheName: string
  readonly contentType: (key: string) => string | undefined
  readonly pattern: URLPattern
}

const serveImage = ({ contentType, key, method }: StoredImage): Promise<Response> =>
  serveObject({
    bucket: env.MEDIA,
    headers: (object) => objectHeaders({ object, objectHeaders: { cacheControl: IMMUTABLE_CACHE_CONTROL, contentType } }),
    key,
    method,
  })

const serveCachedImage = async ({ image, url }: { readonly image: StoredImage; readonly url: URL }): Promise<Response> => {
  const cache = await caches.open(image.cacheName)
  const cacheKey = new Request(url)

  const cached = await cache.match(cacheKey)
  if (cached !== undefined) {
    return cached
  }

  const response = await serveImage(image)
  if (response.ok) {
    waitUntil(cache.put(cacheKey, response.clone()))
  }

  return response
}

export const serveStoredImage = ({
  request,
  storedImageRoute: { cacheName, contentType: contentTypeOf, pattern },
}: {
  readonly request: Request
  readonly storedImageRoute: StoredImageRoute
}): Promise<Response> => {
  if (!isReadRequest(request)) {
    return Promise.resolve(methodNotAllowed())
  }

  const url = new URL(request.url)
  const key = url.pathname.slice(MEDIA_PATH_PREFIX.length + 1)

  const contentType = contentTypeOf(key)
  if (!pattern.test(url) || contentType === undefined) {
    return Promise.resolve(emptyResponse({ status: HTTP_STATUS.NOT_FOUND }))
  }

  const image = { cacheName, contentType, key, method: request.method }

  return request.method === HTTP_METHOD.HEAD ? serveImage(image) : serveCachedImage({ image, url })
}
