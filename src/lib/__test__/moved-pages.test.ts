import { existsSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { ROUTE_PATHS } from "~/src/modules/_core/constants/route-paths"

import { MOVED_PAGES } from "~/src/data/moved-pages"
import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"

import { findMovedPage, redirectToMovedPage } from "~/src/lib/moved-pages"

import { ROUTES } from "~/src/routes"

const ROUTE_VALUES: ReadonlySet<string> = new Set(ROUTE_PATHS.values())

const SECTION_IDS: ReadonlySet<string> = new Set(Object.values(MARKETING_SECTION_IDS))

const isContentPage = ({ locale, path }: { readonly locale: string; readonly path: string }): boolean =>
  existsSync(`content${path}.${locale}.mdx`) || existsSync(`content${path}/index.${locale}.mdx`)

const isPageInEveryLocale = (path: string): boolean =>
  ROUTE_VALUES.has(path) || I18N.SUPPORTED_LOCALES.every((locale) => isContentPage({ locale, path }))

describe("MOVED_PAGES", () => {
  it("names each old address once", () => {
    expect(new Set(MOVED_PAGES.map(({ from }) => from)).size).toBe(MOVED_PAGES.length)
  })

  it.each(MOVED_PAGES)("$from is no page today, and $to is one in every locale", ({ from, hash = "", to }) => {
    expect(ROUTE_VALUES.has(from)).toBe(false)
    expect(isPageInEveryLocale(to), to).toBe(true)
    expect(["", ...SECTION_IDS]).toContain(hash)

    for (const locale of I18N.SUPPORTED_LOCALES) {
      expect(isContentPage({ locale, path: from }), `${from} in ${locale}`).toBe(false)
    }
  })
})

describe("findMovedPage", () => {
  it.each(MOVED_PAGES)("finds $from without a locale, with a locale and with the old site's language prefix", (page) => {
    expect(findMovedPage(page.from)).toBe(page)
    expect(findMovedPage(`/de-DE${page.from}`)).toBe(page)
    expect(findMovedPage(`/en-US${page.from}`)).toBe(page)
    expect(findMovedPage(`/pl${page.from}`)).toBe(page)
    expect(findMovedPage(`${page.from}/`)).toBe(page)
  })

  it.each([ROUTES.HOME, "/pl-PL/terms", "/signup/extra"])("leaves %s, which did not move, alone", (pathname) => {
    expect(findMovedPage(pathname)).toBeUndefined()
  })
})

describe("redirectToMovedPage", () => {
  const pricing = { from: "/pricing", hash: MARKETING_SECTION_IDS.PRICING, to: ROUTES.HOME }

  it.each([
    [
      "https://saasyland.com/pricing?ref=awesome-shadcn-ui.com",
      pricing,
      `https://saasyland.com/?ref=awesome-shadcn-ui.com#${pricing.hash}`,
    ],
    ["https://saasyland.com/pl/pricing", pricing, `https://saasyland.com/pl-PL#${pricing.hash}`],
    [
      "https://saasyland.com/uk-UA/docs/reference/file-naming",
      { from: "/docs/reference/file-naming", to: "/docs/conventions/files-and-naming" },
      "https://saasyland.com/uk-UA/docs/conventions/files-and-naming",
    ],
  ])("answers %s with a permanent redirect in the request's locale, keeping its query", (request, page, location) => {
    const response = redirectToMovedPage({ ...page, url: new URL(request) })

    expect(response.status).toBe(HTTP_STATUS.MOVED_PERMANENTLY)
    expect(response.headers.get("location")).toBe(location)
  })
})
