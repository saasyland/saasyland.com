import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { LOCALES, TEXT_DIRECTION } from "~/src/modules/_core/constants/locale"
import { getLocaleDirection, getLocaleName, isLocaleCode } from "~/src/modules/_core/utils/locale"

afterEach(() => {
  vi.restoreAllMocks()
})

describe("locale catalog", () => {
  it("keeps locale codes unique and BCP 47 shaped", () => {
    expect.hasAssertions()
    expect(new Set(LOCALES.map(({ code }) => code)).size).toBe(LOCALES.length)
    for (const locale of LOCALES) {
      expect(locale.code).toMatch(/^[a-z]{2}-[A-Z]{2}$/u)
    }
  })

  it("lists every locale the application serves", () => {
    expect(I18N.SUPPORTED_LOCALES.filter((locale) => !isLocaleCode(locale))).toStrictEqual([])
  })

  it("recognizes known and rejects unknown codes", () => {
    expect.hasAssertions()
    expect(isLocaleCode("en-US")).toBe(true)
    expect(isLocaleCode("xx-XX")).toBe(false)
  })

  it("resolves text direction with an ltr fallback", () => {
    expect.hasAssertions()
    expect(getLocaleDirection("ar-SA")).toBe(TEXT_DIRECTION.RIGHT_TO_LEFT)
    expect(getLocaleDirection("en-US")).toBe(TEXT_DIRECTION.LEFT_TO_RIGHT)
    expect(getLocaleDirection("xx-XX")).toBe(TEXT_DIRECTION.LEFT_TO_RIGHT)
  })

  it("names each language in its own language with a leading capital", () => {
    expect(getLocaleName("pl-PL")).toBe("Polski")
    expect(getLocaleName("de-DE")).toBe("Deutsch")
    expect(getLocaleName("en-US")).toBe("English")
  })

  it("falls back to the locale code when the runtime has no display name", () => {
    const of = vi.spyOn(Intl.DisplayNames.prototype, "of").mockReturnValue(undefined)
    expect(getLocaleName("pl-PL")).toBe("Pl-PL")
    expect(of).toHaveBeenCalledExactlyOnceWith("pl")
  })
})
