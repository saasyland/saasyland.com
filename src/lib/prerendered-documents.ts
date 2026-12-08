import { env } from "cloudflare:workers"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"

const HTML = /^text\/html(?:\s*;|$)/iu

export const CDN_CACHE_CONTROL_HEADER = "Cloudflare-CDN-Cache-Control"

export const CDN_CACHE_CONTROL = {
  DOCUMENT: "public, max-age=31536000",
  OTHER: "no-store",
} as const

export const isDocument = (response: Response): boolean =>
  response.status === HTTP_STATUS.OK && HTML.test(response.headers.get("Content-Type") ?? "")

export const PrerenderedDocuments = {
  async fetch(request: Request): Promise<Response> {
    const asset = await env.ASSETS.fetch(request)
    const response = new Response(asset.body, asset)
    response.headers.set(CDN_CACHE_CONTROL_HEADER, isDocument(asset) ? CDN_CACHE_CONTROL.DOCUMENT : CDN_CACHE_CONTROL.OTHER)

    return response
  },
} satisfies ExportedHandler<Cloudflare.Env>
