export const TWO_FACTOR = {
  INTENT: {
    DISABLE: "disable",
    ENABLE: "enable",
    REGENERATE: "regenerate",
  },
  METHOD: {
    TOTP: "totp",
  },
  MUTATION_KEYS: {
    ALL: ["two-factor"],
    DISABLE: ["two-factor", "disableTwoFactor"],
    ENABLE: ["two-factor", "enableTwoFactor"],
    GENERATE_BACKUP_CODES: ["two-factor", "generateBackupCodes"],
    VERIFY_BACKUP_CODE: ["two-factor", "verifyBackupCode"],
    VERIFY_TOTP: ["two-factor", "verifyTotp"],
  },
  STAFF_NEEDS: ["app", "password", "codes"],
  TOTP_KEY_BLOCK: /(?<block>.{4})(?!$)/gu,
} as const
