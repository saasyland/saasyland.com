import "@tanstack/react-start/server-only"

import { env } from "cloudflare:workers"

import * as zod from "zod"

import { CACHE_CONTROL, HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { SIGNED_DOWNLOAD_PATH, verifyDownload } from "~/src/modules/lesson-attachment/lesson-attachment.download"
import { attachmentContentType, attachmentObjectKey } from "~/src/modules/lesson-attachment/lesson-attachment.files"

import { emptyResponse } from "~/src/lib/http/http"
import { objectHeaders, serveObject } from "~/src/lib/http/media-response"

const signedPathSchema = zod.object({
  attachmentId: zod.string(),
  contentType: zod.string(),
  expires: zod.string(),
  fileName: zod.string(),
  signature: zod.string(),
})

const downloadHeaders = ({
  contentType,
  fileName,
  object,
}: {
  readonly contentType: string
  readonly fileName: string
  readonly object: R2Object
}): Headers => {
  const headers = objectHeaders({ object, objectHeaders: { cacheControl: CACHE_CONTROL.PRIVATE, contentType } })
  headers.set("Content-Disposition", `attachment; filename="${fileName}"`)

  return headers
}

const serveSigned = async ({
  attachmentId,
  contentType,
  expires,
  fileName,
  method,
  signature,
}: zod.infer<typeof signedPathSchema> & { readonly method: string }): Promise<Response> => {
  if (await verifyDownload({ attachmentId, expires, fileName, now: Date.now(), secret: env.AUTH_SECRET, signature })) {
    return serveObject({
      bucket: env.MEDIA,
      headers: (object) => downloadHeaders({ contentType, fileName, object }),
      key: attachmentObjectKey({ attachmentId, fileName }),
      method,
    })
  }

  return emptyResponse({ status: HTTP_STATUS.FORBIDDEN })
}

export const serveAttachment = async ({ request }: { readonly request: Request }): Promise<Response> => {
  const groups = SIGNED_DOWNLOAD_PATH.exec(request.url)?.pathname.groups

  const signed = signedPathSchema.safeParse({ ...groups, contentType: attachmentContentType(groups?.["fileName"] ?? "") })
  if (signed.success) {
    return serveSigned({ ...signed.data, method: request.method })
  }

  return emptyResponse({ status: HTTP_STATUS.NOT_FOUND })
}
