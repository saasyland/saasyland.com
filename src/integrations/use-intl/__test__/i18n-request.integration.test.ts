import { getRequest } from "@tanstack/react-start/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { createTestRequestUrl } from "~/src/platform/testing/lib/test-request"

import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { loadNamespace } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

describe("request locale and messages", () => {
  it("resolves locale and its messages", async () => {
    vi.mocked(getRequest).mockReturnValue(new Request(createTestRequestUrl("/pl-PL/docs")))

    expect(getCurrentLocale()).toBe("pl-PL")
    await expect(loadNamespace({ locale: getCurrentLocale(), namespace: "pages.landing" })).resolves.toHaveProperty("hero.title")
  })

  it("uses the default locale for unprefixed requests", () => {
    vi.mocked(getRequest).mockReturnValue(new Request(createTestRequestUrl("/docs")))

    expect(getCurrentLocale()).toBe(I18N.DEFAULT_LOCALE)
  })
})
