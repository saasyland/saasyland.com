import { expect, it, vi } from "vite-plus/test"

import { LOCALE } from "~/src/integrations/use-intl/i18n.config"

import { CONTENT_TYPE, FETCH_METADATA, HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { withUtf8Charset } from "~/src/modules/_core/utils/content-type"

import worker from "~/src/server"

it("lets a failure of the app itself reach the Worker, which answers a page with a page instead of TanStack Start's JSON", async () => {
  const logged = vi.spyOn(console, "error").mockReturnValue()

  const response = await worker.fetch(
    new Request("https://localhost/pl-PL/auth/sign-in", { headers: { Accept: CONTENT_TYPE.HTML, [FETCH_METADATA.DEST]: "document" } }),
  )

  expect(response.status).toBe(HTTP_STATUS.INTERNAL_SERVER_ERROR)
  expect(response.headers.get("Content-Type")).toBe(withUtf8Charset(CONTENT_TYPE.HTML))
  await expect(response.text()).resolves.toContain(`<html lang="${LOCALE.PL_PL}">`)
  expect(logged).toHaveBeenCalledOnce()
})
