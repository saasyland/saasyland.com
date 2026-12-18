import "@tanstack/react-start/server-only"

import { env } from "cloudflare:workers"

import * as zod from "zod"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { SIGNED_DOWNLOAD_PATH, verifyDownload } from "~/src/modules/lesson-attachment/lesson-attachment.download"
import { attachmentContentType, attachmentObjectKey } from "~/src/modules/lesson-attachment/lesson-attachment.files"

import { isReadRequest } from "~/src/lib/http"
import { emptyResponse, methodNotAllowed, objectHeaders, serveObject } from "~/src/lib/media-response"

const CACHE_CONTROL = "private, no-store"

const signedPathSchema = zod.object({
  attachmentId: zod.string(),
  expires: zod.string(),
  fileName: zod.string(),
  signature: zod.string(),
})

interface Download {
  readonly contentType: string
  readonly fileName: string
  readonly key: string
}

const downloadHeaders = ({
  download: { contentType, fileName },
  object,
}: {
  readonly download: Download
  readonly object: R2Object
}): Headers => {
  const headers = objectHeaders({ object, objectHeaders: { cacheControl: CACHE_CONTROL, contentType } })
  headers.set("Content-Disposition", `attachment; filename="${fileName}"`)

  return headers
}

export const serveAttachment = async (request: Request): Promise<Response> => {
  if (!isReadRequest(request)) {
    return methodNotAllowed()
  }

  const signed = signedPathSchema.safeParse(SIGNED_DOWNLOAD_PATH.exec(request.url)?.pathname.groups)
  if (!signed.success) {
    return emptyResponse({ status: HTTP_STATUS.NOT_FOUND })
  }

  const { attachmentId, expires, fileName, signature } = signed.data

  const contentType = attachmentContentType(fileName)
  if (contentType === undefined) {
    return emptyResponse({ status: HTTP_STATUS.NOT_FOUND })
  }

  if (!(await verifyDownload({ attachmentId, expires, fileName, now: Date.now(), secret: env.AUTH_SECRET, signature }))) {
    return emptyResponse({ status: HTTP_STATUS.FORBIDDEN })
  }

  const download = { contentType, fileName, key: attachmentObjectKey({ attachmentId, fileName }) }

  return serveObject({
    bucket: env.MEDIA,
    headers: (object) => downloadHeaders({ download, object }),
    key: download.key,
    method: request.method,
  })
}
