import * as zod from "zod"

import { emailSchema } from "~/src/integrations/better-auth/auth.zod"

import { MIN_FIELD_LENGTH } from "~/src/modules/_core/constants/zod-fields"
import {
  BUSINESS_ADDRESS_MAX_LENGTH,
  BUSINESS_LOGO_MAX_BYTES,
  BUSINESS_LOGO_SOURCE_TYPES,
  BUSINESS_NAME_MAX_LENGTH,
} from "~/src/modules/business-profile/business-profile.constants"
import { BUSINESS_LOGO_FORMATS, logoEntries } from "~/src/modules/business-profile/business-profile.logo"

import { formatOfType } from "~/src/lib/files/file-format"

const updateBusinessProfile = zod.object({
  address: zod.string().trim().max(BUSINESS_ADDRESS_MAX_LENGTH, { error: "addressMaxLength" }),
  name: zod.string().trim().min(MIN_FIELD_LENGTH, { error: "nameRequired" }).max(BUSINESS_NAME_MAX_LENGTH, { error: "nameMaxLength" }),
  supportEmail: zod.string().trim().pipe(emailSchema),
})

const logoImage = zod
  .file({ error: "fileRequired" })
  .min(MIN_FIELD_LENGTH, { error: "fileRequired" })
  .max(BUSINESS_LOGO_MAX_BYTES, { error: "logoTooLarge" })

const businessLogoSource = zod.object({
  file: logoImage.mime(Object.values(BUSINESS_LOGO_SOURCE_TYPES), { error: "logoTypeUnsupported" }),
})

const uploadBusinessLogo = zod
  .instanceof(FormData)
  .transform((form) => logoEntries(form))
  .pipe(zod.object({ image: logoImage }))
  .transform(({ image }, context) => {
    const format = formatOfType({ contentType: image.type, formats: BUSINESS_LOGO_FORMATS })
    if (format) {
      return { extension: format.extension, image }
    }

    context.addIssue({ code: "custom", input: image, message: "logoTypeUnsupported" })

    return zod.NEVER
  })

export const businessProfileZodSchemas = {
  businessLogoSource,
  updateBusinessProfile,
  uploadBusinessLogo,
}
