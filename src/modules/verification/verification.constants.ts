export const VERIFICATION = {
  EMAIL_PURPOSE: {
    REPEATED_SIGN_UP: "repeated-sign-up",
    RESET_PASSWORD: "reset-password",
    VERIFY_EMAIL: "verify-email",
  },
  MUTATION_KEYS: {
    REQUEST_PASSWORD_RESET: ["verification", "requestPasswordReset"],
    RESET_PASSWORD: ["verification", "resetPassword"],
    SEND_EMAIL: ["verification", "sendVerificationEmail"],
  },
  POLL_MS: 5000,
  RESEND: {
    COOLDOWN_SECONDS: 60,
    STATUS: {
      IDLE: "idle",
      LIMITED: "limited",
      SENT: "sent",
    },
  },
  VERIFY_EMAIL_STATUS: {
    CONFIRMED: "confirmed",
    INVALID: "invalid",
    PENDING: "pending",
  },
} as const
