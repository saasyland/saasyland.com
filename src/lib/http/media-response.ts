import { HTTP } from "~/src/modules/_core/constants/http"

import { emptyResponse } from "~/src/lib/http/http"

export const objectHeaders = ({
  object,
  objectHeaders: { cacheControl, contentType },
}: {
  readonly object: R2Object
  readonly objectHeaders: {
    readonly cacheControl: string
    readonly contentType: string
  }
}): Headers =>
  new Headers({
    [HTTP.HEADER.CACHE_CONTROL]: cacheControl,
    "Content-Length": String(object.size),
    "Content-Type": contentType,
    ETag: object.httpEtag,
  })

export const serveObject = async ({
  bucket,
  headers,
  key,
  method,
}: {
  readonly bucket: R2Bucket
  readonly headers: (object: R2Object) => Headers
  readonly key: string
  readonly method: string
}): Promise<Response> => {
  if (method === HTTP.METHOD.HEAD) {
    const head = await bucket.head(key)

    return emptyResponse(head ? { headers: headers(head), status: HTTP.STATUS.OK } : { status: HTTP.STATUS.NOT_FOUND })
  }

  const object = await bucket.get(key)

  return object ? new Response(object.body, { headers: headers(object) }) : emptyResponse({ status: HTTP.STATUS.NOT_FOUND })
}
