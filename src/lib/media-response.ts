import { CACHE_CONTROL_HEADER, HTTP_METHOD, HTTP_STATUS, READ_METHODS } from "~/src/modules/_core/constants/api"

export const emptyResponse = ({ headers = {}, status }: { readonly headers?: HeadersInit; readonly status: number }): Response =>
  new Response(undefined, { headers, status })

export const methodNotAllowed = (): Response =>
  emptyResponse({ headers: { Allow: READ_METHODS.join(", ") }, status: HTTP_STATUS.METHOD_NOT_ALLOWED })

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
    if (head === null) {
      return emptyResponse({ status: HTTP_STATUS.NOT_FOUND })
    }

    return emptyResponse({ headers: headers(head), status: HTTP_STATUS.OK })
  }

  const object = await bucket.get(key)

  return object === null ? emptyResponse({ status: HTTP_STATUS.NOT_FOUND }) : new Response(object.body, { headers: headers(object) })
}
