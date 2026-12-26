import { API_ERROR, type Api } from "@saasyland/stack/api"

import { LICENSE_API_BODY_MAX_BYTES, LICENSE_API_RETRY_AFTER_SECONDS, LICENSE_STATUS } from "~/src/modules/license/license.constants"

export const ADDRESS_RATE_LIMIT_PREFIX = "cli:address:"

export const BODY_TOO_LARGE = {
  code: API_ERROR.INVALID_REQUEST,
  issues: [{ message: `Larger than ${LICENSE_API_BODY_MAX_BYTES} bytes`, path: "body" }],
} as const satisfies Api["error"]

export const LICENSE_KEY_RATE_LIMIT_PREFIX = "cli:key:"

export const NO_ENDPOINT = {
  code: API_ERROR.INVALID_REQUEST,
  issues: [{ message: "No endpoint of this API answers this method and path", path: "url" }],
} as const satisfies Api["error"]

export const REDACTED_LICENSE_KEY = "[licence key]"

export const REFUSED_STATUSES = {
  [LICENSE_STATUS.REFUNDED]: API_ERROR.LICENSE_REFUNDED,
  [LICENSE_STATUS.REVOKED]: API_ERROR.LICENSE_REVOKED,
} as const

export const SERVICE_UNAVAILABLE = { code: API_ERROR.SERVICE_UNAVAILABLE, retryAfterSeconds: LICENSE_API_RETRY_AFTER_SECONDS } as const
export const UNKNOWN_ENDPOINT = { errors: [API_ERROR.INVALID_REQUEST], route: "/$" } as const
