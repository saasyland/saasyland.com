export const VERIFICATION_MUTATION_KEYS = {
  REQUEST_PASSWORD_RESET: ["verification", "requestPasswordReset"],
  RESET_PASSWORD: ["verification", "resetPassword"],
  SEND_EMAIL: ["verification", "sendVerificationEmail"],
} as const

export const RESEND_COOLDOWN_SECONDS = 60

export const RESEND_STATUS = {
  IDLE: "idle",
  LIMITED: "limited",
  SENT: "sent",
} as const

export const VERIFICATION_POLL_MS = 5000

export const VERIFICATION_EMAIL_PURPOSE = {
  REPEATED_SIGN_UP: "repeated-sign-up",
  RESET_PASSWORD: "reset-password",
  VERIFY_EMAIL: "verify-email",
} as const

export const VERIFY_EMAIL_STATUS = {
  CONFIRMED: "confirmed",
  INVALID: "invalid",
  PENDING: "pending",
} as const

export type VerifyEmailStatus = (typeof VERIFY_EMAIL_STATUS)[keyof typeof VERIFY_EMAIL_STATUS]
