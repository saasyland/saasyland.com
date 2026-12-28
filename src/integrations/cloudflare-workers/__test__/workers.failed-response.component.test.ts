import { describe, expect, it } from "vite-plus/test"

import { failedResponse } from "~/src/integrations/cloudflare-workers/workers.failed-response"
import { testTranslator } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { HTTP } from "~/src/modules/_core/constants/http"
import { LOCAL_SERVER } from "~/src/modules/_core/constants/local-server"
import { withUtf8Charset } from "~/src/modules/_core/utils/content-type"

import { ROUTES } from "~/src/routes"

const FAILURE = new Error("The page could not be read")

const pageRequest = (locale: I18n["locale"]): Request =>
  new Request(new URL(localizePathname({ locale, pathname: ROUTES.HOME }), LOCAL_SERVER.ORIGIN))

describe(failedResponse, () => {
  it.each(I18N.SUPPORTED_LOCALES)(
    "says in %s what happened and links to the same address, without a script or another file",
    async (locale) => {
      const t = testTranslator({ locale, namespace: NAMESPACES.ERRORS.GLOBAL })
      const response = failedResponse({ error: FAILURE, request: pageRequest(locale) })
      const page = new DOMParser().parseFromString(await response.text(), HTTP.CONTENT_TYPE.HTML)

      expect([page.documentElement.lang, page.title]).toStrictEqual([locale, t("title")])
      expect(["h1", "p", "a"].map((selector) => page.querySelector(selector)?.textContent)).toStrictEqual([
        t("title"),
        t("description"),
        t("retry"),
      ])
      expect(page.querySelector("a")?.getAttribute("href")).toBe("")
      expect(page.querySelectorAll("script, link, img")).toHaveLength(0)
    },
  )

  it("is HTML with status 500 that no browser or cache keeps", () => {
    const response = failedResponse({ error: FAILURE, request: pageRequest(I18N.DEFAULT_LOCALE) })

    expect(response.status).toBe(HTTP.STATUS.INTERNAL_SERVER_ERROR)
    expect(response.headers.get("Content-Type")).toBe(withUtf8Charset(HTTP.CONTENT_TYPE.HTML))
    expect(response.headers.get(HTTP.HEADER.CACHE_CONTROL)).toBe(HTTP.CACHE_CONTROL.NO_STORE)
  })
})
