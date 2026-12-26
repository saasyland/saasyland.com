import { BUSINESS_LOGOS_DIRECTORY, MEDIA_PATH_PREFIX } from "~/src/modules/_core/constants/static-files"
import { BUSINESS_LOGO_FIELD, BUSINESS_LOGO_STORED_TYPES } from "~/src/modules/business-profile/business-profile.constants"

import { fileFormats } from "~/src/lib/files/file-format"

export const BUSINESS_LOGO_FORMATS = fileFormats(BUSINESS_LOGO_STORED_TYPES)

export const logoObjectKey = ({ extension, logoId }: { readonly extension: string; readonly logoId: string }): string =>
  `${BUSINESS_LOGOS_DIRECTORY}/${logoId}.${extension}`

export const businessLogoPath = (logo: string): string => `${MEDIA_PATH_PREFIX}/${logo}`

export const logoFormData = (image: Blob): FormData => {
  const form = new FormData()
  form.set(BUSINESS_LOGO_FIELD, image)

  return form
}

export const logoEntries = (form: FormData) => ({ image: form.get(BUSINESS_LOGO_FIELD) })
