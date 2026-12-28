import "@tanstack/react-start/server-only"

import { env } from "cloudflare:workers"

import type * as zod from "zod"

import { HTTP } from "~/src/modules/_core/constants/http"
import { SIGNED_DOWNLOAD_PATH, verifyDownload } from "~/src/modules/lesson-attachment/lesson-attachment.download"
import { attachmentContentType, attachmentObjectKey } from "~/src/modules/lesson-attachment/lesson-attachment.utils"
import { lessonAttachmentZodSchemas } from "~/src/modules/lesson-attachment/lesson-attachment.zod"

import { emptyResponse } from "~/src/lib/http/http"
import { objectHeaders, serveObject } from "~/src/lib/http/media-response"

const downloadHeaders = ({
  contentType,
  fileName,
  object,
}: {
  readonly contentType: string
  readonly fileName: string
  readonly object: R2Object
}): Headers => {
  const headers = objectHeaders({ object, objectHeaders: { cacheControl: HTTP.CACHE_CONTROL.PRIVATE, contentType } })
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
}: zod.output<typeof lessonAttachmentZodSchemas.signedDownload> & { readonly method: string }): Promise<Response> => {
  if (await verifyDownload({ attachmentId, expires, fileName, now: Date.now(), secret: env.AUTH_SECRET, signature })) {
    return serveObject({
      bucket: env.MEDIA,
      headers: (object) => downloadHeaders({ contentType, fileName, object }),
      key: attachmentObjectKey({ attachmentId, fileName }),
      method,
    })
  }

  return emptyResponse({ status: HTTP.STATUS.FORBIDDEN })
}

export const serveAttachment = async ({ request }: { readonly request: Request }): Promise<Response> => {
  const groups = SIGNED_DOWNLOAD_PATH.exec(request.url)?.pathname.groups

  const signed = lessonAttachmentZodSchemas.signedDownload.safeParse({
    ...groups,
    contentType: attachmentContentType(groups?.["fileName"] ?? ""),
  })
  if (signed.success) {
    return serveSigned({ ...signed.data, method: request.method })
  }

  return emptyResponse({ status: HTTP.STATUS.NOT_FOUND })
}
