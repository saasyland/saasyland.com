import "@tanstack/react-start/server-only"

import { env } from "cloudflare:workers"

import { apiZodSchemas } from "@saasyland/stack/api"
import * as zod from "zod"

import { CACHE_CONTROL, HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { SIGNED_BUNDLE_PATH, bundleObjectKey, verifyBundle } from "~/src/modules/license/license.bundles"
import { BUNDLE_CONTENT_TYPE } from "~/src/modules/license/license.constants"

import { emptyResponse } from "~/src/lib/http"
import { objectHeaders, serveObject } from "~/src/lib/media-response"

const signedPathSchema = zod.object({ expiry: zod.string(), signature: zod.string(), version: apiZodSchemas.version })

export const serveBundle = async (request: Request): Promise<Response> => {
  const signed = signedPathSchema.safeParse(SIGNED_BUNDLE_PATH.exec(request.url)?.pathname.groups)
  if (!signed.success) {
    return emptyResponse({ status: HTTP_STATUS.NOT_FOUND })
  }

  const { expiry, signature, version } = signed.data
  if (await verifyBundle({ expiry, now: Date.now(), secret: env.AUTH_SECRET, signature, version })) {
    return serveObject({
      bucket: env.BUNDLES,

      headers: (object) =>
        objectHeaders({ object, objectHeaders: { cacheControl: CACHE_CONTROL.PRIVATE, contentType: BUNDLE_CONTENT_TYPE } }),

      key: bundleObjectKey(version),
      method: request.method,
    })
  }

  return emptyResponse({ status: HTTP_STATUS.FORBIDDEN })
}
