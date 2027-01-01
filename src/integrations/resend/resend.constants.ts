export const RESEND = {
  BATCH_LIMIT: 100,
  EMAIL_HEADER: {
    LIST_UNSUBSCRIBE: "List-Unsubscribe",
    LIST_UNSUBSCRIBE_POST: "List-Unsubscribe-Post",
  },
  ERROR: { INVALID_IDEMPOTENT_REQUEST: "invalid_idempotent_request" },
  ONE_CLICK_UNSUBSCRIBE: "List-Unsubscribe=One-Click",
  RECIPIENT_PLACEHOLDER: "<recipient>",
} as const
