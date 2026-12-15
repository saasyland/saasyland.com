import { HTTP_METHOD, HTTP_STATUS } from "~/src/modules/_core/constants/api"

export const MEDIA_PATH_PREFIX = "/media"

const READ_METHODS = new Set<string>([HTTP_METHOD.GET, HTTP_METHOD.HEAD])

export const emptyResponse = (status: number, headers: HeadersInit = {}): Response => new Response(undefined, { headers, status })

export const isReadRequest = ({ method }: Request): boolean => READ_METHODS.has(method)

export const methodNotAllowed = (): Response => emptyResponse(HTTP_STATUS.METHOD_NOT_ALLOWED, { Allow: [...READ_METHODS].join(", ") })

interface ObjectHeaders {
  readonly cacheControl: string
  readonly contentType: string
}

export const objectHeaders = ({ cacheControl, contentType }: ObjectHeaders, object: R2Object): Headers =>
  new Headers({
    "Cache-Control": cacheControl,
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
    return head === null ? emptyResponse(HTTP_STATUS.NOT_FOUND) : emptyResponse(HTTP_STATUS.OK, headers(head))
  }

  const object = await bucket.get(key)
  return object === null ? emptyResponse(HTTP_STATUS.NOT_FOUND) : new Response(object.body, { headers: headers(object) })
}
