import { existsSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"

import { MOVED_PAGES } from "~/src/data/moved-pages"
import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"

import { findMovedPage, redirectToMovedPage } from "~/src/lib/moved-pages"
import { ROUTE_PATHS } from "~/src/lib/route-paths"

import { ROUTES } from "~/src/routes"

const ROUTE_VALUES: ReadonlySet<string> = new Set(ROUTE_PATHS.values())

const SECTION_IDS: ReadonlySet<string> = new Set(Object.values(MARKETING_SECTION_IDS))

const isContentPage = (path: string, locale: string): boolean =>
  existsSync(`content${path}.${locale}.mdx`) || existsSync(`content${path}/index.${locale}.mdx`)

describe("MOVED_PAGES", () => {
  it("names each old address once", () => {
    expect(new Set(MOVED_PAGES.map(({ from }) => from)).size).toBe(MOVED_PAGES.length)
  })

  it.each(MOVED_PAGES)("$from is no page today, and $to is one in every locale", ({ from, hash, to }) => {
    expect(ROUTE_VALUES.has(from)).toBe(false)
    expect(ROUTE_VALUES.has(to) || I18N.SUPPORTED_LOCALES.every((locale) => isContentPage(to, locale)), to).toBe(true)
    expect(hash === undefined || SECTION_IDS.has(hash), hash).toBe(true)

    for (const locale of I18N.SUPPORTED_LOCALES) {
      expect(isContentPage(from, locale), `${from} in ${locale}`).toBe(false)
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

  it.each([`${ROUTES.DOCS.PROJECT.CHANGELOG}/2026-11-15`, `/pl-PL${ROUTES.DOCS.PROJECT.CHANGELOG}/2026-11-15/`])(
    "sends %s, the page a day of the changelog had, to that day on the changelog",
    (pathname) => {
      expect(findMovedPage(pathname)).toStrictEqual({
        from: `${ROUTES.DOCS.PROJECT.CHANGELOG}/2026-11-15`,
        hash: "2026-11-15",
        to: ROUTES.DOCS.PROJECT.CHANGELOG,
      })
    },
  )

  it.each([ROUTES.HOME, "/pl-PL/terms", "/signup/extra", `${ROUTES.DOCS.PROJECT.CHANGELOG}/latest`])(
    "leaves %s, which did not move, alone",
    (pathname) => {
      expect(findMovedPage(pathname)).toBeUndefined()
    },
  )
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
      "https://saasyland.com/de-DE/docs/project/changelog/2026-11-15",
      { from: "/docs/project/changelog/2026-11-15", hash: "2026-11-15", to: ROUTES.DOCS.PROJECT.CHANGELOG },
      "https://saasyland.com/de-DE/docs/project/changelog#2026-11-15",
    ],
    [
      "https://saasyland.com/uk-UA/docs/reference/file-naming",
      { from: "/docs/reference/file-naming", to: "/docs/conventions/files-and-naming" },
      "https://saasyland.com/uk-UA/docs/conventions/files-and-naming",
    ],
  ])("answers %s with a permanent redirect in the request's locale, keeping its query", (request, page, location) => {
    const response = redirectToMovedPage(new URL(request), page)

    expect(response.status).toBe(HTTP_STATUS.MOVED_PERMANENTLY)
    expect(response.headers.get("location")).toBe(location)
  })
})
