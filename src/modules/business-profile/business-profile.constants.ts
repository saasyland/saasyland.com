import { EMAIL_MAX_LENGTH } from "~/src/integrations/better-auth/auth.constants"

import { CONTENT_TYPE } from "~/src/modules/_core/constants/api"
import { BYTES_PER_MEGABYTE } from "~/src/modules/_core/constants/file-size"
import { SECONDS_PER_MINUTE } from "~/src/modules/_core/constants/time"

export const BUSINESS_ADDRESS_MAX_LENGTH = 500
export const BUSINESS_LOGO_EDGE_CACHE_NAME = "logos"
export const BUSINESS_LOGO_FIELD = "image"
export const BUSINESS_LOGO_MAX_MEGABYTES = 10
export const BUSINESS_LOGO_MAX_BYTES = BUSINESS_LOGO_MAX_MEGABYTES * BYTES_PER_MEGABYTE
export const BUSINESS_LOGO_MAX_SIDE = 512
export const BUSINESS_LOGO_QUALITY = 0.9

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

export const BUSINESS_LOGO_UPLOADS_PER_MINUTE = 10
export const BUSINESS_LOGO_UPLOAD_RATE_LIMIT = { max: BUSINESS_LOGO_UPLOADS_PER_MINUTE, window: SECONDS_PER_MINUTE } as const
export const BUSINESS_NAME_MAX_LENGTH = 120
export const BUSINESS_PROFILE_ID = "business"

export const BUSINESS_PROFILE_MUTATION_KEYS = {
  REMOVE_LOGO: ["business-profile", "removeBusinessLogo"],
  UPDATE: ["business-profile", "updateBusinessProfile"],
  UPLOAD_LOGO: ["business-profile", "uploadBusinessLogo"],
} as const

export const BUSINESS_PROFILE_QUERY_KEYS = {
  ALL: ["business-profile"],
  DETAIL: ["business-profile", "getBusinessProfile"],
} as const

export const BUSINESS_PROFILE_VALIDATION_PARAMS: Record<string, Record<string, number>> = {
  addressMaxLength: { max: BUSINESS_ADDRESS_MAX_LENGTH },
  emailMaxLength: { max: EMAIL_MAX_LENGTH },
  logoTooLarge: { max: BUSINESS_LOGO_MAX_MEGABYTES },
  nameMaxLength: { max: BUSINESS_NAME_MAX_LENGTH },
}
