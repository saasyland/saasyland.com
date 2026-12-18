import { getRequest } from "@tanstack/react-start/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

const request = ({ cookie, path }: { readonly cookie?: string; readonly path: string }) =>
  new Request(`http://127.0.0.1:3000${path}`, { headers: cookie === undefined ? {} : { cookie } })

describe("locale resolution without route parameters", () => {
  it("narrows a supported path prefix to the locale union", () => {
    vi.mocked(getRequest).mockReturnValue(request({ path: "/pl-PL/docs" }))
    expect(getCurrentLocale()).toBe("pl-PL")
  })
  it("does not interpret unknown prefixes as supported locales", () => {
    vi.mocked(getRequest).mockReturnValue(request({ path: "/zz-ZZ/docs" }))
    expect(getCurrentLocale()).toBe("en-US")
  })
  it("ignores the locale cookie for server function requests, which carry no page", () => {
    vi.mocked(getRequest).mockReturnValue(request({ cookie: `${I18N.COOKIE_NAME}=pl-PL`, path: "/_serverFn/example" }))
    expect(getCurrentLocale()).toBe(I18N.DEFAULT_LOCALE)
  })
})
