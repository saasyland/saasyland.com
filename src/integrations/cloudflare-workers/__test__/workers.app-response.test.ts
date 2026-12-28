import { describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { HTTP } from "~/src/modules/_core/constants/http"
import { withUtf8Charset } from "~/src/modules/_core/utils/content-type"

import worker from "~/src/server"

describe("the answer of the app", () => {
  it("lets a failure of the app itself reach the Worker, which answers a page with a page instead of TanStack Start's JSON", async () => {
    const logged = vi.spyOn(console, "error").mockReturnValue()

    const response = await worker.fetch(
      new Request("https://localhost/pl-PL/auth/sign-in", {
        headers: { Accept: HTTP.CONTENT_TYPE.HTML, [HTTP.FETCH_METADATA.DEST]: "document" },
      }),
    )

    expect(response.status).toBe(HTTP.STATUS.INTERNAL_SERVER_ERROR)
    expect(response.headers.get("Content-Type")).toBe(withUtf8Charset(HTTP.CONTENT_TYPE.HTML))
    await expect(response.text()).resolves.toContain(`<html lang="${I18N.SUPPORTED_LOCALE.PL_PL}">`)
    expect(logged).toHaveBeenCalledOnce()
  })
})
