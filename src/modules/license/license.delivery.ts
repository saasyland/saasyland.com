import "@tanstack/react-start/server-only"

import { env } from "cloudflare:workers"

import type * as zod from "zod"

import { HTTP } from "~/src/modules/_core/constants/http"
import { SIGNED_BUNDLE_PATH, bundleObjectKey, verifyBundle } from "~/src/modules/license/license.bundles"
import { LICENSE } from "~/src/modules/license/license.constants"
import { licenseZodSchemas } from "~/src/modules/license/license.zod"

import { emptyResponse } from "~/src/lib/http/http"
import { objectHeaders, serveObject } from "~/src/lib/http/media-response"

const serveSigned = async ({
  expiry,
  method,
  signature,
  version,
}: zod.output<typeof licenseZodSchemas.signedBundle> & { readonly method: string }): Promise<Response> => {
  if (await verifyBundle({ expiry, now: Date.now(), secret: env.AUTH_SECRET, signature, version })) {
    return serveObject({
      bucket: env.BUNDLES,

      headers: (object) =>
        objectHeaders({ object, objectHeaders: { cacheControl: HTTP.CACHE_CONTROL.PRIVATE, contentType: LICENSE.BUNDLE.CONTENT_TYPE } }),

      key: bundleObjectKey(version),
      method,
    })
  }

  return emptyResponse({ status: HTTP.STATUS.FORBIDDEN })
}

export const serveBundle = async ({ request }: { readonly request: Request }): Promise<Response> => {
  const signed = licenseZodSchemas.signedBundle.safeParse(SIGNED_BUNDLE_PATH.exec(request.url)?.pathname.groups)
  if (signed.success) {
    return serveSigned({ ...signed.data, method: request.method })
  }

  return emptyResponse({ status: HTTP.STATUS.NOT_FOUND })
}
