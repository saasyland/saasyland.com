import { getRequest } from "@tanstack/react-start/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { createCookieHeader, createTestRequestUrl } from "~/src/platform/testing/lib/test-request"

import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

describe("locale resolution without route parameters", () => {
  it("narrows a supported path prefix to the locale union", () => {
    vi.mocked(getRequest).mockReturnValue(new Request(createTestRequestUrl("/pl-PL/docs")))

    expect(getCurrentLocale()).toBe("pl-PL")
  })

  it("does not interpret unknown prefixes as supported locales", () => {
    vi.mocked(getRequest).mockReturnValue(new Request(createTestRequestUrl("/zz-ZZ/docs")))

    expect(getCurrentLocale()).toBe("en-US")
  })

  it("ignores the locale cookie for server function requests, which carry no page", () => {
    vi.mocked(getRequest).mockReturnValue(
      new Request(createTestRequestUrl("/_serverFn/example"), {
        headers: { cookie: createCookieHeader({ name: I18N.COOKIE_NAME, value: "pl-PL" }) },
      }),
    )

    expect(getCurrentLocale()).toBe(I18N.DEFAULT_LOCALE)
  })
})
