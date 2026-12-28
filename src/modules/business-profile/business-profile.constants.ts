import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { HTTP } from "~/src/modules/_core/constants/http"
import { TIME } from "~/src/modules/_core/constants/time"

export const BUSINESS_PROFILE = {
  ID: "business",
  LIMITS: { addressMaxLength: 500, emailMaxLength: AUTH.LIMITS.emailMaxLength, logoMaxMegabytes: 10, nameMaxLength: 120 },
  LOGO: {
    EDGE_CACHE_NAME: "logos",
    FIELD: "image",
    MAX_SIDE: 512,
    QUALITY: 0.9,
    SOURCE_TYPES: {
      avif: HTTP.CONTENT_TYPE.AVIF,
      jpeg: HTTP.CONTENT_TYPE.JPEG,
      png: HTTP.CONTENT_TYPE.PNG,
      webp: HTTP.CONTENT_TYPE.WEBP,
    },
    STORED_TYPES: {
      png: HTTP.CONTENT_TYPE.PNG,
      webp: HTTP.CONTENT_TYPE.WEBP,
    },
    UPLOAD_RATE_LIMIT: { max: 10, window: TIME.SECONDS_PER_MINUTE },
  },
  MUTATION_KEYS: {
    REMOVE_LOGO: ["business-profile", "removeBusinessLogo"],
    UPDATE: ["business-profile", "updateBusinessProfile"],
    UPLOAD_LOGO: ["business-profile", "uploadBusinessLogo"],
  },
  QUERY_KEYS: {
    ALL: ["business-profile"],
    DETAIL: ["business-profile", "getBusinessProfile"],
  },
} as const
