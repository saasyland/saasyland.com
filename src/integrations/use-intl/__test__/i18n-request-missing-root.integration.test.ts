import { getRequest } from "@tanstack/react-start/server"
import { expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { createCookieHeader, createTestRequestUrl } from "~/src/lib/testing/lib/test-request"

it("defaults a request without a locale segment even when a previous locale cookie exists", () => {
  vi.mocked(getRequest).mockReturnValue(
    new Request(createTestRequestUrl("/"), { headers: { cookie: createCookieHeader({ name: I18N.COOKIE_NAME, value: "pl-PL" }) } }),
  )

  expect(getCurrentLocale()).toBe(I18N.DEFAULT_LOCALE)
})
