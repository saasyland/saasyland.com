import * as zod from "zod"

import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"

import { FILE_SIZE } from "~/src/modules/_core/constants/file-size"
import { ZOD_FIELDS } from "~/src/modules/_core/constants/zod-fields"
import type { ColumnFields } from "~/src/modules/_core/types/column-fields"
import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"
import { BUSINESS_PROFILE } from "~/src/modules/business-profile/business-profile.constants"
import type { businessProfile } from "~/src/modules/business-profile/business-profile.schema"
import { BUSINESS_LOGO_FORMATS, logoEntries } from "~/src/modules/business-profile/business-profile.utils"

import { formatOfType } from "~/src/lib/files/file-format"

const updateBusinessProfile = zod.object({
  address: zod.string().trim().max(BUSINESS_PROFILE.LIMITS.addressMaxLength, { error: "addressMaxLength" }),
  name: zod
    .string()
    .trim()
    .min(ZOD_FIELDS.MIN_LENGTH, { error: "nameRequired" })
    .max(BUSINESS_PROFILE.LIMITS.nameMaxLength, { error: "nameMaxLength" }),
  supportEmail: zod.string().trim().pipe(authZodSchemas.email),
} satisfies ColumnFields<typeof businessProfile>)

const logoImage = fieldsZodSchemas.requiredFile.max(BUSINESS_PROFILE.LIMITS.logoMaxMegabytes * FILE_SIZE.BYTES_PER_MEGABYTE, {
  error: "logoTooLarge",
})

const businessLogoSource = zod.object({
  file: logoImage.mime(Object.values(BUSINESS_PROFILE.LOGO.SOURCE_TYPES), { error: "logoTypeUnsupported" }),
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
