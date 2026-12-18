import "@tanstack/react-start/server-only"

import { env, waitUntil } from "cloudflare:workers"

import * as zod from "zod"

import { IMMUTABLE_CACHE_CONTROL } from "~/src/platform/static-files"

import { HTTP_METHOD, HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { mediaContentType, videoObjectKey } from "~/src/modules/video/video.files"
import { verifyPlayback } from "~/src/modules/video/video.playback"

import { isReadRequest } from "~/src/lib/http"
import { emptyResponse, methodNotAllowed, objectHeaders, serveObject } from "~/src/lib/media-response"

const MEDIA_REQUEST = /^\/media\/(?<expires>[\da-z]{1,10})\.(?<signature>[\da-f]{64})\/(?<videoId>[\da-f-]{36})\/(?<file>[\w./-]+)$/u
const BYTE_RANGE = /^bytes=(?<start>\d*)-(?<end>\d*)$/u

const CLIENT_CACHE_CONTROL = "private, max-age=86400, immutable"
const EDGE_CACHE_PATH = "/media/_"
const EDGE_CACHE_NAME = "media"
const INCLUSIVE_END = 1

const mediaRequestSchema = zod.object({
  expires: zod.string(),
  file: zod.string(),
  signature: zod.string(),
  videoId: zod.string(),
})

const rangeSchema = zod.object({ end: zod.string(), start: zod.string() }).refine(({ end, start }) => start !== "" || end !== "")

interface ByteRange {
  readonly length: number
  readonly offset: number
}

const mediaHeaders = ({ contentType, object }: { readonly contentType: string; readonly object: R2Object }): Headers => {
  const headers = objectHeaders({ object, objectHeaders: { cacheControl: CLIENT_CACHE_CONTROL, contentType } })
  headers.set("Accept-Ranges", "bytes")

  return headers
}

const serveObjectOf = ({ contentType, key, method }: { readonly contentType: string; readonly key: string; readonly method: string }) =>
  serveObject({ bucket: env.MEDIA, headers: (object) => mediaHeaders({ contentType, object }), key, method })

const satisfiableRanges = ({ header, size }: { readonly header: string; readonly size: number }): ByteRange[] => {
  const parsed = rangeSchema.safeParse(BYTE_RANGE.exec(header)?.groups)
  if (!parsed.success) {
    return []
  }

  const { end, start } = parsed.data
  if (start === "") {
    const suffix = Math.min(Number(end), size)

    return [{ length: suffix, offset: size - suffix }]
  }

  const offset = Number(start)
  const lastByte = size - INCLUSIVE_END

  const last = end === "" ? lastByte : Math.min(Number(end), lastByte)
  if (offset > last) {
    return []
  }

  return [{ length: last - offset + INCLUSIVE_END, offset }]
}

const servePartial = async ({
  contentType,
  header,
  key,
}: {
  readonly contentType: string
  readonly header: string
  readonly key: string
}) => {
  const head = await env.MEDIA.head(key)
  if (head === null) {
    return emptyResponse({ status: HTTP_STATUS.NOT_FOUND })
  }

  const [range] = satisfiableRanges({ header, size: head.size })
  if (range === undefined) {
    return emptyResponse({ headers: { "Content-Range": `bytes */${String(head.size)}` }, status: HTTP_STATUS.RANGE_NOT_SATISFIABLE })
  }

  const object = await env.MEDIA.get(key, { range })
  if (object === null) {
    return emptyResponse({ status: HTTP_STATUS.NOT_FOUND })
  }

  const headers = mediaHeaders({ contentType, object })
  headers.set("Content-Length", String(range.length))
  headers.set(
    "Content-Range",
    `bytes ${String(range.offset)}-${String(range.offset + range.length - INCLUSIVE_END)}/${String(object.size)}`,
  )

  return new Response(object.body, { headers, status: HTTP_STATUS.PARTIAL_CONTENT })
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
  const cache = await caches.open(EDGE_CACHE_NAME)

  const cached = await cache.match(cacheKey)
  if (cached !== undefined) {
    const response = new Response(cached.body, cached)
    response.headers.set("Cache-Control", CLIENT_CACHE_CONTROL)

    return response
  }

  const response = await serveObjectOf({ contentType, key, method })
  if (response.ok) {
    const edgeCopy = response.clone()
    edgeCopy.headers.set("Cache-Control", IMMUTABLE_CACHE_CONTROL)
    waitUntil(cache.put(cacheKey, edgeCopy))
  }

  return response
}

export const serveMedia = async (request: Request): Promise<Response> => {
  if (!isReadRequest(request)) {
    return methodNotAllowed()
  }

  const url = new URL(request.url)

  const parsed = mediaRequestSchema.safeParse(MEDIA_REQUEST.exec(url.pathname)?.groups)
  if (!parsed.success) {
    return emptyResponse({ status: HTTP_STATUS.NOT_FOUND })
  }

  const { expires, file, signature, videoId } = parsed.data

  const contentType = mediaContentType(file)
  if (contentType === undefined) {
    return emptyResponse({ status: HTTP_STATUS.NOT_FOUND })
  }

  if (!(await verifyPlayback({ expires, now: Date.now(), secret: env.AUTH_SECRET, signature, videoId }))) {
    return emptyResponse({ status: HTTP_STATUS.FORBIDDEN })
  }

  const key = videoObjectKey({ file, videoId })

  if (request.method === HTTP_METHOD.HEAD) {
    return serveObjectOf({ contentType, key, method: request.method })
  }

  const range = request.headers.get("Range")
  if (range !== null) {
    return servePartial({ contentType, header: range, key })
  }

  return serveWhole({
    cacheKey: new Request(new URL(`${EDGE_CACHE_PATH}/${videoId}/${file}`, url)),
    contentType,
    key,
    method: request.method,
  })
}
