import { MEDIA_PATH_PREFIX } from "~/src/platform/static-files"

import { CONTENT_TYPE } from "~/src/modules/_core/constants/api"
import { BYTES_PER_MEGABYTE } from "~/src/modules/_core/constants/file-size"

import { fileFormats } from "~/src/lib/file-format"

const BUSINESS_LOGO_KEY_PREFIX = "logos"

export const BUSINESS_LOGO_PATH_PREFIX = `${MEDIA_PATH_PREFIX}/${BUSINESS_LOGO_KEY_PREFIX}`

export const BUSINESS_LOGO_MAX_SIDE = 512

export const BUSINESS_LOGO_MAX_MEGABYTES = 10

export const BUSINESS_LOGO_MAX_BYTES = BUSINESS_LOGO_MAX_MEGABYTES * BYTES_PER_MEGABYTE

export const BUSINESS_LOGO_SOURCE_TYPES = {
  avif: CONTENT_TYPE.AVIF,
  jpeg: CONTENT_TYPE.JPEG,
  png: CONTENT_TYPE.PNG,
  webp: CONTENT_TYPE.WEBP,
} as const

export const BUSINESS_LOGO_STORED_TYPES = {
  png: CONTENT_TYPE.PNG,
  webp: CONTENT_TYPE.WEBP,
} as const

export const BUSINESS_LOGO_FORMATS = fileFormats(BUSINESS_LOGO_STORED_TYPES)

export const BUSINESS_LOGO_QUALITY = 0.9

export const BUSINESS_LOGO_UPLOADS_PER_MINUTE = 10

const IMAGE_FIELD = "image"

export const logoObjectKey = ({ extension, logoId }: { readonly extension: string; readonly logoId: string }): string =>
  `${BUSINESS_LOGO_KEY_PREFIX}/${logoId}.${extension}`

export const businessLogoPath = (logo: string): string => `${MEDIA_PATH_PREFIX}/${logo}`

export const logoFormData = (image: Blob): FormData => {
  const form = new FormData()
  form.set(IMAGE_FIELD, image)

  return form
}

export const logoEntries = (form: FormData) => ({ image: form.get(IMAGE_FIELD) })
