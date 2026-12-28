import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"
import { BUSINESS_PROFILE } from "~/src/modules/business-profile/business-profile.constants"

import { fileFormats } from "~/src/lib/files/file-format"

export const BUSINESS_LOGO_FORMATS = fileFormats(BUSINESS_PROFILE.LOGO.STORED_TYPES)

export const logoObjectKey = ({ extension, logoId }: { readonly extension: string; readonly logoId: string }): string =>
  `${STATIC_FILES.DIRECTORY.BUSINESS_LOGOS}/${logoId}.${extension}`

export const businessLogoPath = (logo: string): string => `${STATIC_FILES.PATH_PREFIX.MEDIA}/${logo}`

export const logoFormData = (image: Blob): FormData => {
  const form = new FormData()
  form.set(BUSINESS_PROFILE.LOGO.FIELD, image)

  return form
}

export const logoEntries = (form: FormData) => ({ image: form.get(BUSINESS_PROFILE.LOGO.FIELD) })
