import { getRequest } from "@tanstack/react-start/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { createCookieHeader, createTestRequestUrl } from "~/src/lib/testing/lib/test-request"

import { ROUTES } from "~/src/routes"

describe(getCurrentLocale, () => {
  it.each([
    ...I18N.SUPPORTED_LOCALES.map((locale) => ({ locale, pathname: localizePathname({ locale, pathname: ROUTES.REFUNDS }) })),
    { locale: I18N.SUPPORTED_LOCALE.PL_PL, pathname: "/pl-PL" },
    { locale: I18N.SUPPORTED_LOCALE.EN_US, pathname: ROUTES.DOCS.INDEX },
    { locale: I18N.SUPPORTED_LOCALE.EN_US, pathname: "/zz-ZZ/docs" },
  ])("reads $locale from a request for $pathname", ({ locale, pathname }) => {
    vi.mocked(getRequest).mockReturnValue(new Request(createTestRequestUrl(pathname)))

    expect(getCurrentLocale()).toBe(locale)
  })

  it.each(["/", "/_serverFn/example"])("ignores the locale cookie of a request for %s", (pathname) => {
    const cookie = createCookieHeader({ name: I18N.COOKIE_NAME, value: I18N.SUPPORTED_LOCALE.PL_PL })
    vi.mocked(getRequest).mockReturnValue(new Request(createTestRequestUrl(pathname), { headers: { cookie } }))

    expect(getCurrentLocale()).toBe(I18N.DEFAULT_LOCALE)
  })
})
