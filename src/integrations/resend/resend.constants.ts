import type { ErrorResponse } from "resend"

export const RESEND_BATCH_LIMIT = 100

export const RESEND_IDEMPOTENCY_KEY_HOURS = 24

export const RESEND_ERROR = {
  KEY_USED_WITH_OTHER_PAYLOAD: "invalid_idempotent_request",
} as const satisfies Record<string, ErrorResponse["name"]>

export const EMAIL_HEADER = {
  LIST_UNSUBSCRIBE: "List-Unsubscribe",
  LIST_UNSUBSCRIBE_POST: "List-Unsubscribe-Post",
} as const

export const ONE_CLICK_UNSUBSCRIBE = "List-Unsubscribe=One-Click"
