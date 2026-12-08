import { env } from "cloudflare:workers"

import { afterEach, expect, it, vi } from "vite-plus/test"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"

import { CDN_CACHE_CONTROL, CDN_CACHE_CONTROL_HEADER, PrerenderedDocuments, isDocument } from "~/src/lib/prerendered-documents"

afterEach(() => {
  vi.restoreAllMocks()
})

const DOCUMENT_REQUEST = "https://localhost/docs/index.html"

it("keeps a prerendered page in Cloudflare's cache for this version of the Worker, with the static file's own headers and body", async () => {
  const assets = vi
    .spyOn(env.ASSETS, "fetch")
    .mockResolvedValueOnce(new Response("<html>Page</html>", { headers: { "Content-Type": "text/html; charset=utf-8", ETag: '"page"' } }))
  const request = new Request(DOCUMENT_REQUEST)

  const response = await PrerenderedDocuments.fetch(request)

  expect(assets).toHaveBeenCalledExactlyOnceWith(request)
  expect(response.status).toBe(HTTP_STATUS.OK)
  expect(response.headers.get(CDN_CACHE_CONTROL_HEADER)).toBe(CDN_CACHE_CONTROL.DOCUMENT)
  expect(response.headers.get("ETag")).toBe('"page"')
  expect(await response.text()).toBe("<html>Page</html>")
})

it.each([
  { kind: "missing page", response: () => new Response("Not found", { status: HTTP_STATUS.NOT_FOUND }) },
  { kind: "file that is no page", response: () => new Response("{}", { headers: { "Content-Type": "application/json" } }) },
  { kind: "answer to a conditional request", response: () => new Response(undefined, { status: HTTP_STATUS.NOT_MODIFIED }) },
])("never keeps a $kind in Cloudflare's cache, where only pages belong", async ({ response }) => {
  vi.spyOn(env.ASSETS, "fetch").mockResolvedValueOnce(response())

  const answer = await PrerenderedDocuments.fetch(new Request(DOCUMENT_REQUEST))

  expect(answer.headers.get(CDN_CACHE_CONTROL_HEADER)).toBe(CDN_CACHE_CONTROL.OTHER)
})

it.each([
  { document: true, type: "text/html" },
  { document: true, type: "TEXT/HTML; charset=utf-8" },
  { document: false, type: "text/htmlx" },
  { document: false, type: "" },
])("tells whether a response of type '$type' is a page", ({ document, type }) => {
  expect(isDocument(new Response("", { headers: { "Content-Type": type } }))).toBe(document)
})
