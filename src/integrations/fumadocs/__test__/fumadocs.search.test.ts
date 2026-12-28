import { getRequest } from "@tanstack/react-start/server"
import { SEARCH_INDEXES } from "virtual:docs-search"
import { describe, expect, it, vi } from "vite-plus/test"

import { searchDocs } from "~/src/integrations/fumadocs/fumadocs.search"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { HTTP } from "~/src/modules/_core/constants/http"

vi.mock(import("virtual:docs-search"), () => import("~/src/lib/testing/mocks/docs-search"))

describe(searchDocs, () => {
  it("fails with the address and the status when the index of the locale cannot be downloaded", async () => {
    vi.mocked(getRequest).mockReturnValue(new Request("http://127.0.0.1:3000/en-US/docs"))
    vi.stubGlobal("fetch", () => Promise.resolve(new Response("Not found", { status: HTTP.STATUS.NOT_FOUND })))

    await expect(searchDocs("install")).rejects.toThrow(
      `The docs search index ${SEARCH_INDEXES[I18N.SUPPORTED_LOCALE.EN_US]} answered ${HTTP.STATUS.NOT_FOUND}`,
    )
  })

  it("downloads the index again after a failed download", async () => {
    vi.mocked(getRequest).mockReturnValue(new Request("http://127.0.0.1:3000/en-US/docs"))
    const download = vi
      .fn<() => Promise<Response>>()
      .mockResolvedValueOnce(new Response("Unavailable", { status: HTTP.STATUS.SERVICE_UNAVAILABLE }))
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
    vi.stubGlobal("fetch", download)

    await expect(searchDocs("install")).rejects.toThrow(
      `The docs search index ${SEARCH_INDEXES[I18N.SUPPORTED_LOCALE.EN_US]} answered ${HTTP.STATUS.SERVICE_UNAVAILABLE}`,
    )
    await expect(searchDocs("install")).rejects.toThrow("Failed to fetch")
    expect(download).toHaveBeenCalledTimes(2)
  })
})
