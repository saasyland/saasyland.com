import { HTTP_STATUS, READ_METHODS } from "~/src/modules/_core/constants/api"

const HTML = /^text\/html(?:\s*;|$)/iu

export const isReadRequest = ({ method }: Request): boolean => READ_METHODS.includes(method)

export const isHtmlDocument = (response: Response): boolean =>
  response.status === HTTP_STATUS.OK && HTML.test(response.headers.get("Content-Type") ?? "")

export const emptyResponse = ({ headers = {}, status }: { readonly headers?: HeadersInit; readonly status: number }): Response =>
  new Response(undefined, { headers, status })

export const methodNotAllowed = (): Response =>
  emptyResponse({ headers: { Allow: READ_METHODS.join(", ") }, status: HTTP_STATUS.METHOD_NOT_ALLOWED })
