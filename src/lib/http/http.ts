import { HTTP } from "~/src/modules/_core/constants/http"

const HTML = /^text\/html(?:\s*;|$)/iu
const HTML_ACCEPTED = /(?:^|,)\s*(?:text\/html|application\/xhtml\+xml)(?:\s*;|,|$)/iu
const DOCUMENT_DESTINATIONS = new Set(["document", "frame", "iframe"])
const READ_METHODS = new Set<string>(HTTP.READ_METHODS)

export const isReadRequest = ({ method }: Request): boolean => READ_METHODS.has(method)

export const isDocumentRequest = ({ headers }: Request): boolean =>
  DOCUMENT_DESTINATIONS.has(headers.get(HTTP.FETCH_METADATA.DEST) ?? "document") &&
  HTML_ACCEPTED.test(headers.get("Accept") ?? HTTP.CONTENT_TYPE.HTML)

export const isHtmlDocument = (response: Response): boolean =>
  response.status === HTTP.STATUS.OK && HTML.test(response.headers.get("Content-Type") ?? "")

export const emptyResponse = ({ headers = {}, status }: { readonly headers?: HeadersInit; readonly status: number }): Response =>
  new Response(undefined, { headers, status })

export const methodNotAllowed = (): Response =>
  emptyResponse({ headers: { Allow: HTTP.READ_METHODS.join(", ") }, status: HTTP.STATUS.METHOD_NOT_ALLOWED })
