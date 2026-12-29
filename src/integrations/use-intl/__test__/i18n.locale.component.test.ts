import { describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { deLocalizeUrl, getCurrentLocale, localizeUrl } from "~/src/integrations/use-intl/i18n.locale"

import { ROUTES } from "~/src/routes"

vi.mock(import("@tanstack/react-start"), async (importOriginal) => {
  const actual = await importOriginal()

  return {
    ...actual,
    createIsomorphicFn: () => Object.assign(actual.createIsomorphicFn(), { server: () => actual.createIsomorphicFn() }),
  }
})

describe("the locale in the browser", () => {
  it.each([
    ["/", I18N.SUPPORTED_LOCALE.EN_US],
    ["/pl-PL/docs", I18N.SUPPORTED_LOCALE.PL_PL],
  ])("resolves the browser locale at %s", (pathname, locale) => {
    vi.stubGlobal("location", { pathname })

    expect(getCurrentLocale()).toBe(locale)
  })

  it("rewrites only URL paths and preserves search and fragments", () => {
    vi.stubGlobal("location", { pathname: "/pl-PL/docs" })
    const original = new URL("https://example.com/docs?q=one#heading")

    expect(localizeUrl(original).href).toBe("https://example.com/pl-PL/docs?q=one#heading")
    expect(original.pathname).toBe(ROUTES.DOCS.INDEX)
    expect(deLocalizeUrl(new URL("https://example.com/pl-PL/docs?q=one#heading")).href).toBe(original.href)
  })
})
