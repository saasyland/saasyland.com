import "@tanstack/react-start/server-only"

import { env, waitUntil } from "cloudflare:workers"

import type * as zod from "zod"

import { HTTP } from "~/src/modules/_core/constants/http"
import { VIDEO } from "~/src/modules/video/video.constants"
import { verifyPlayback } from "~/src/modules/video/video.playback"
import type { Video } from "~/src/modules/video/video.types"
import { mediaContentType, videoObjectKey } from "~/src/modules/video/video.utils"
import { videoZodSchemas } from "~/src/modules/video/video.zod"

import { emptyResponse } from "~/src/lib/http/http"
import { objectHeaders, serveObject } from "~/src/lib/http/media-response"

const mediaHeaders = ({ contentType, object }: { readonly contentType: string; readonly object: R2Object }): Headers => {
  const headers = objectHeaders({ object, objectHeaders: { cacheControl: HTTP.CACHE_CONTROL.PRIVATE_IMMUTABLE, contentType } })
  headers.set("Accept-Ranges", "bytes")

  return headers
}

const serveObjectOf = ({ contentType, key, method }: { readonly contentType: string; readonly key: string; readonly method: string }) =>
  serveObject({ bucket: env.MEDIA, headers: (object) => mediaHeaders({ contentType, object }), key, method })

const rangesOf = ({ end, size, start }: zod.output<typeof videoZodSchemas.byteRange> & { readonly size: number }) => {
  if (!/\d/u.test(start)) {
    const suffix = Math.min(Number(end), size)

    return [{ length: suffix, offset: size - suffix }]
  }

  const offset = Number(start)
  const lastByte = size - 1

  const last = /\d/u.test(end) ? Math.min(Number(end), lastByte) : lastByte
  if (offset > last) {
    return []
  }

  return [{ length: last - offset + 1, offset }]
}

const satisfiableRanges = ({ header, size }: { readonly header: string; readonly size: number }) => {
  const parsed = videoZodSchemas.byteRange.safeParse(VIDEO.BYTE_RANGE.exec(header)?.groups)

  return parsed.success ? rangesOf({ ...parsed.data, size }) : []
}

const serveRange = async ({
  contentType,
  key,
  range,
}: {
  readonly contentType: string
  readonly key: string
  readonly range: ReturnType<typeof rangesOf>[number]
}): Promise<Response> => {
  const object = await env.MEDIA.get(key, { range })
  if (object) {
    const headers = mediaHeaders({ contentType, object })
    headers.set("Content-Length", `${range.length}`)
    headers.set("Content-Range", `bytes ${range.offset}-${range.offset + range.length - 1}/${object.size}`)

    return new Response(object.body, { headers, status: HTTP.STATUS.PARTIAL_CONTENT })
  }

  return emptyResponse({ status: HTTP.STATUS.NOT_FOUND })
}

const servePartial = async ({
  contentType,
  header,
  key,
}: {
  readonly contentType: string
  readonly header: string
  readonly key: string
}): Promise<Response> => {
  const head = await env.MEDIA.head(key)

  const [range] = head ? satisfiableRanges({ header, size: head.size }) : []
  if (range) {
    return serveRange({ contentType, key, range })
  }

  if (head) {
    return emptyResponse({ headers: { "Content-Range": `bytes */${head.size}` }, status: HTTP.STATUS.RANGE_NOT_SATISFIABLE })
  }

  return emptyResponse({ status: HTTP.STATUS.NOT_FOUND })
}

const serveWhole = async ({
  cacheKey,
  contentType,
  key,
  method,
}: {
  readonly cacheKey: Request
  readonly contentType: string
  readonly key: string
  readonly method: string
}) => {
  const cache = await caches.open(VIDEO.MEDIA.EDGE_CACHE_NAME)

  const cached = await cache.match(cacheKey)
  if (cached) {
    const response = new Response(cached.body, cached)
    response.headers.set(HTTP.HEADER.CACHE_CONTROL, HTTP.CACHE_CONTROL.PRIVATE_IMMUTABLE)

    return response
  }

  const response = await serveObjectOf({ contentType, key, method })
  if (response.ok) {
    const edgeCopy = response.clone()
    edgeCopy.headers.set(HTTP.HEADER.CACHE_CONTROL, HTTP.CACHE_CONTROL.IMMUTABLE)
    waitUntil(cache.put(cacheKey, edgeCopy))
  }

  return response
}

const serveFile = ({
  contentType,
  file,
  request: { headers, method, url },
  videoId,
}: {
  readonly contentType: string
  readonly file: string
  readonly request: Request
  readonly videoId: Video["select"]["id"]
}): Promise<Response> => {
  const key = videoObjectKey({ file, videoId })
  if (method === HTTP.METHOD.HEAD) {
    return serveObjectOf({ contentType, key, method })
  }

  const range = headers.get("Range")
  if (range) {
    return servePartial({ contentType, header: range, key })
  }

  return serveWhole({ cacheKey: new Request(new URL(`${VIDEO.MEDIA.EDGE_CACHE_PATH}/${videoId}/${file}`, url)), contentType, key, method })
}

const serveSigned = async ({
  contentType,
  expires,
  file,
  request,
  signature,
  videoId,
}: zod.output<typeof videoZodSchemas.mediaRequest> & { readonly request: Request }): Promise<Response> => {
  if (await verifyPlayback({ expires, now: Date.now(), secret: env.AUTH_SECRET, signature, videoId })) {
    return serveFile({ contentType, file, request, videoId })
  }

  return emptyResponse({ status: HTTP.STATUS.FORBIDDEN })
}

export const serveMedia = async ({ request }: { readonly request: Request }): Promise<Response> => {
  const groups = VIDEO.MEDIA.REQUEST.exec(new URL(request.url).pathname)?.groups

  const parsed = videoZodSchemas.mediaRequest.safeParse({ ...groups, contentType: mediaContentType(groups?.["file"] ?? "") })
  if (parsed.success) {
    return serveSigned({ ...parsed.data, request })
  }

  return emptyResponse({ status: HTTP.STATUS.NOT_FOUND })
}
