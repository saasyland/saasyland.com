import { expect, it } from "vite-plus/test"

import { failedResponse } from "~/src/integrations/cloudflare-workers/workers.failed-response"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { loadNamespace } from "~/src/integrations/use-intl/i18n.messages"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { CACHE_CONTROL, CACHE_CONTROL_HEADER, CONTENT_TYPE, HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { LOCAL_SERVER_ORIGIN } from "~/src/modules/_core/constants/local-server"
import { withUtf8Charset } from "~/src/modules/_core/utils/content-type"

import type messages from "~/messages/en-US/errors.global.json"
import { ROUTES } from "~/src/routes"

const FAILURE = new Error("The page could not be read")

const pageRequest = (locale: SupportedLocale): Request =>
  new Request(new URL(localizePathname({ locale, pathname: ROUTES.HOME }), LOCAL_SERVER_ORIGIN))

it.each(I18N.SUPPORTED_LOCALES)(
  "says in %s what happened and links to the same address, without a script or another file",
  async (locale) => {
    const { description, retry, title } = await loadNamespace<typeof messages>({ locale, namespace: "errors.global" })

    const response = failedResponse({ error: FAILURE, request: pageRequest(locale) })
    const page = new DOMParser().parseFromString(await response.text(), CONTENT_TYPE.HTML)

    expect([page.documentElement.lang, page.title]).toStrictEqual([locale, title])
    expect(["h1", "p", "a"].map((selector) => page.querySelector(selector)?.textContent)).toStrictEqual([title, description, retry])
    expect(page.querySelector("a")?.getAttribute("href")).toBe("")
    expect(page.querySelectorAll("script, link, img")).toHaveLength(0)
  },
)

it("is HTML with status 500 that no browser or cache keeps", () => {
  const response = failedResponse({ error: FAILURE, request: pageRequest(I18N.DEFAULT_LOCALE) })

  expect(response.status).toBe(HTTP_STATUS.INTERNAL_SERVER_ERROR)
  expect(response.headers.get("Content-Type")).toBe(withUtf8Charset(CONTENT_TYPE.HTML))
  expect(response.headers.get(CACHE_CONTROL_HEADER)).toBe(CACHE_CONTROL.NO_STORE)
})
