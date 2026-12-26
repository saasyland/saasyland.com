import { getRequest } from "@tanstack/react-start/server"
import { afterEach, expect, it, vi } from "vite-plus/test"

import { searchDocs } from "~/src/integrations/fumadocs/fumadocs.search"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"

const { SEARCH_INDEX } = vi.hoisted(() => ({ SEARCH_INDEX: "/_build/search-index-1.json" }))

vi.mock(import("virtual:docs-search"), () => ({
  SEARCH_INDEXES: {
    "de-DE": SEARCH_INDEX,
    "en-US": SEARCH_INDEX,
    "es-ES": SEARCH_INDEX,
    "fr-FR": SEARCH_INDEX,
    "it-IT": SEARCH_INDEX,
    "ja-JP": SEARCH_INDEX,
    "pl-PL": SEARCH_INDEX,
    "pt-BR": SEARCH_INDEX,
    "uk-UA": SEARCH_INDEX,
  },
}))

afterEach(() => {
  vi.unstubAllGlobals()
})

it("fails with the address and the status when the index of the locale cannot be downloaded", async () => {
  vi.mocked(getRequest).mockReturnValue(new Request("http://127.0.0.1:3000/en-US/docs"))
  vi.stubGlobal("fetch", () => Promise.resolve(new Response("Not found", { status: HTTP_STATUS.NOT_FOUND })))

  await expect(searchDocs("install")).rejects.toThrow(`The docs search index ${SEARCH_INDEX} answered ${HTTP_STATUS.NOT_FOUND}`)
})

it("downloads the index again after a failed download", async () => {
  vi.mocked(getRequest).mockReturnValue(new Request("http://127.0.0.1:3000/en-US/docs"))
  const download = vi
    .fn<() => Promise<Response>>()
    .mockResolvedValueOnce(new Response("Unavailable", { status: HTTP_STATUS.SERVICE_UNAVAILABLE }))
    .mockRejectedValueOnce(new TypeError("Failed to fetch"))
  vi.stubGlobal("fetch", download)

  await expect(searchDocs("install")).rejects.toThrow(`The docs search index ${SEARCH_INDEX} answered ${HTTP_STATUS.SERVICE_UNAVAILABLE}`)
  await expect(searchDocs("install")).rejects.toThrow("Failed to fetch")
  expect(download).toHaveBeenCalledTimes(2)
})
