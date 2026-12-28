import { describe, expect, it } from "vite-plus/test"

import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"
import { BUSINESS_PROFILE } from "~/src/modules/business-profile/business-profile.constants"
import {
  BUSINESS_LOGO_FORMATS,
  businessLogoPath,
  logoEntries,
  logoFormData,
  logoObjectKey,
} from "~/src/modules/business-profile/business-profile.utils"

import { formatOfFile, formatOfType } from "~/src/lib/files/file-format"

const LOGO_ID = "0195a2b4-6c8d-7e9f-8a0b-00000000b0b0"

describe("the business logo", () => {
  it("keys a logo by its ID and stored extension and serves it under the media path", () => {
    const key = logoObjectKey({ extension: "webp", logoId: LOGO_ID })

    expect(key).toBe(`logos/${LOGO_ID}.webp`)
    expect(businessLogoPath(key)).toBe(`${STATIC_FILES.PATH_PREFIX.BUSINESS_LOGO}/${LOGO_ID}.webp`)
  })

  it("maps each stored type to its extension and back, and nothing else", () => {
    const png = { contentType: BUSINESS_PROFILE.LOGO.STORED_TYPES.png, extension: "png" }
    const webp = { contentType: BUSINESS_PROFILE.LOGO.STORED_TYPES.webp, extension: "webp" }

    expect(formatOfType({ contentType: BUSINESS_PROFILE.LOGO.STORED_TYPES.png, formats: BUSINESS_LOGO_FORMATS })).toStrictEqual(png)
    expect(formatOfType({ contentType: BUSINESS_PROFILE.LOGO.STORED_TYPES.webp, formats: BUSINESS_LOGO_FORMATS })).toStrictEqual(webp)
    expect(formatOfType({ contentType: "image/gif", formats: BUSINESS_LOGO_FORMATS })).toBeUndefined()
    expect(formatOfFile({ formats: BUSINESS_LOGO_FORMATS, name: `logos/${LOGO_ID}.png` })).toStrictEqual(png)
    expect(formatOfFile({ formats: BUSINESS_LOGO_FORMATS, name: `logos/${LOGO_ID}.gif` })).toBeUndefined()
  })

  it("carries the image in its upload form", () => {
    const image = new File(["logo"], "blob", { type: BUSINESS_PROFILE.LOGO.STORED_TYPES.webp })

    const { image: sent } = logoEntries(logoFormData(image))

    expect(sent).toBeInstanceOf(File)
    expect(logoEntries(new FormData())).toStrictEqual({ image: null })
  })
})
