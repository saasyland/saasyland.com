import { CACHE_CONTROL_HEADER, HTTP_METHOD, HTTP_STATUS } from "~/src/modules/_core/constants/api"

import { emptyResponse } from "~/src/lib/http"

interface ObjectHeaders {
  readonly cacheControl: string
  readonly contentType: string
}

export const objectHeaders = ({
  object,
  objectHeaders: { cacheControl, contentType },
}: {
  readonly object: R2Object
  readonly objectHeaders: ObjectHeaders
}): Headers =>
  new Headers({
    [CACHE_CONTROL_HEADER]: cacheControl,
    "Content-Length": String(object.size),
    "Content-Type": contentType,
    ETag: object.httpEtag,
  })

interface StoredObject {
  readonly bucket: R2Bucket
  readonly headers: (object: R2Object) => Headers
  readonly key: string
  readonly method: string
}

export const serveObject = async ({ bucket, headers, key, method }: StoredObject): Promise<Response> => {
  if (method === HTTP_METHOD.HEAD) {
    const head = await bucket.head(key)
    if (head) {
      return emptyResponse({ headers: headers(head), status: HTTP_STATUS.OK })
    }

    return emptyResponse({ status: HTTP_STATUS.NOT_FOUND })
  }

  const object = await bucket.get(key)

  return object ? new Response(object.body, { headers: headers(object) }) : emptyResponse({ status: HTTP_STATUS.NOT_FOUND })
}
