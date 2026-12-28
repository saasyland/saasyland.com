import { describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { TEXT_DIRECTION } from "~/src/modules/_core/constants/text-direction"
import { getLocaleDirection, getLocaleName } from "~/src/modules/_core/utils/locale"

describe(getLocaleDirection, () => {
  it("reads the direction of a locale from the catalogue", () => {
    expect(getLocaleDirection("ar-SA")).toBe(TEXT_DIRECTION.RIGHT_TO_LEFT)
    expect(getLocaleDirection(I18N.SUPPORTED_LOCALE.EN_US)).toBe(TEXT_DIRECTION.LEFT_TO_RIGHT)
  })

  it("reads a locale outside the catalogue from left to right", () => {
    expect(getLocaleDirection("xx-XX")).toBe(TEXT_DIRECTION.LEFT_TO_RIGHT)
  })
})

describe(getLocaleName, () => {
  it("names each language in its own language with a leading capital", () => {
    expect(getLocaleName(I18N.SUPPORTED_LOCALE.PL_PL)).toBe("Polski")
    expect(getLocaleName(I18N.SUPPORTED_LOCALE.DE_DE)).toBe("Deutsch")
    expect(getLocaleName(I18N.SUPPORTED_LOCALE.EN_US)).toBe("English")
  })

  it("falls back to the locale code when the runtime has no display name", () => {
    const of = vi.spyOn(Intl.DisplayNames.prototype, "of").mockReturnValue(undefined)

    expect(getLocaleName(I18N.SUPPORTED_LOCALE.PL_PL)).toBe("Pl-PL")
    expect(of).toHaveBeenCalledExactlyOnceWith("pl")
  })
})
