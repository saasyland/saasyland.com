import "@tanstack/react-start/server-only"

import { env } from "cloudflare:workers"

import { apiZodSchemas } from "@saasyland/stack/api"
import * as zod from "zod"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { SIGNED_BUNDLE_PATH, bundleObjectKey, verifyBundle } from "~/src/modules/license/license.bundles"
import { BUNDLE_CONTENT_TYPE } from "~/src/modules/license/license.constants"

import { isReadRequest } from "~/src/lib/http"
import { emptyResponse, methodNotAllowed, objectHeaders, serveObject } from "~/src/lib/media-response"

const CACHE_CONTROL = "private, no-store"

const signedPathSchema = zod.object({ expiry: zod.string(), signature: zod.string(), version: apiZodSchemas.version })

export const serveBundle = async (request: Request): Promise<Response> => {
  if (!isReadRequest(request)) {
    return methodNotAllowed()
  }

  const signed = signedPathSchema.safeParse(SIGNED_BUNDLE_PATH.exec(request.url)?.pathname.groups)
  if (!signed.success) {
    return emptyResponse({ status: HTTP_STATUS.NOT_FOUND })
  }

  const { expiry, signature, version } = signed.data
  if (!(await verifyBundle({ expiry, now: Date.now(), secret: env.AUTH_SECRET, signature, version }))) {
    return emptyResponse({ status: HTTP_STATUS.FORBIDDEN })
  }

  return serveObject({
    bucket: env.BUNDLES,
    headers: (object) => objectHeaders({ object, objectHeaders: { cacheControl: CACHE_CONTROL, contentType: BUNDLE_CONTENT_TYPE } }),
    key: bundleObjectKey(version),
    method: request.method,
  })
}
