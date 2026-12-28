import { existsSync } from "node:fs"
import { assert, describe, expect, it } from "vite-plus/test"

import { isMovedPage, pageOfPath, redirectToSuccessor } from "~/src/integrations/cloudflare-workers/workers.moved-pages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { HTTP } from "~/src/modules/_core/constants/http"
import { MOVED_PAGES } from "~/src/modules/_core/constants/moved-pages"
import { routePaths } from "~/src/modules/_core/utils/route-paths"

import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const ROUTE_VALUES: ReadonlySet<string> = new Set(routePaths().values())

const SECTION_HASHES = Object.values(ELEMENT_IDS.MARKETING_SECTION).map((id) => `#${id}`)

const isContentPage = ({ locale, path }: { readonly locale: string; readonly path: string }): boolean =>
  existsSync(`content${path}.${locale}.mdx`) || existsSync(`content${path}/index.${locale}.mdx`)

const isPageInEveryLocale = (path: string): boolean =>
  ROUTE_VALUES.has(path) || I18N.SUPPORTED_LOCALES.every((locale) => isContentPage({ locale, path }))

const MOVES = Object.entries(MOVED_PAGES)

describe("the pages that moved", () => {
  it.each(MOVES)("%s is no page today, and %s is one in every locale", (from, successor) => {
    const { hash, pathname } = new URL(successor, APP_URL)

    expect(ROUTE_VALUES.has(from)).toBe(false)
    expect(isPageInEveryLocale(pathname), pathname).toBe(true)
    expect(["", ...SECTION_HASHES]).toContain(hash)

    for (const locale of I18N.SUPPORTED_LOCALES) {
      expect(isContentPage({ locale, path: from }), `${from} in ${locale}`).toBe(false)
    }
  })
})

describe(isMovedPage, () => {
  it.each(MOVES)("knows %s without a locale, with a locale and with the old site's language prefix", (from) => {
    const addresses = [from, `/de-DE${from}`, `/en-US${from}`, `/pl${from}`, `${from}/`]

    expect(addresses.map((address) => pageOfPath(address))).toStrictEqual(addresses.map(() => from))
    expect(isMovedPage(from)).toBe(true)
  })

  it.each([ROUTES.HOME, "/pl-PL/terms", "/signup/extra"])("leaves %s, which did not move, alone", (pathname) => {
    expect(isMovedPage(pageOfPath(pathname))).toBe(false)
  })
})

describe(redirectToSuccessor, () => {
  it.each([
    [
      "https://saasyland.com/pricing?ref=awesome-shadcn-ui.com",
      `https://saasyland.com/?ref=awesome-shadcn-ui.com#${ELEMENT_IDS.MARKETING_SECTION.PRICING}`,
    ],
    ["https://saasyland.com/pl/pricing", `https://saasyland.com/pl-PL#${ELEMENT_IDS.MARKETING_SECTION.PRICING}`],
    ["https://saasyland.com/uk-UA/docs/reference/file-naming", "https://saasyland.com/uk-UA/docs/conventions/files-and-naming"],
  ])("answers %s with a permanent redirect in the request's locale, keeping its query", (request, location) => {
    const url = new URL(request)
    const page = pageOfPath(url.pathname)
    assert(isMovedPage(page))
    const response = redirectToSuccessor({ page, url })

    expect(response.status).toBe(HTTP.STATUS.MOVED_PERMANENTLY)
    expect(response.headers.get("location")).toBe(location)
  })
})
