export const TOTP_KEY_BLOCK = /(?<block>.{4})(?!$)/gu

export const TWO_FACTOR_INTENT = {
  DISABLE: "disable",
  ENABLE: "enable",
  REGENERATE: "regenerate",
} as const

export type TwoFactorIntent = (typeof TWO_FACTOR_INTENT)[keyof typeof TWO_FACTOR_INTENT]

export const TWO_FACTOR_METHOD = {
  TOTP: "totp",
} as const

export const TWO_FACTOR_MUTATION_KEYS = {
  ALL: ["two-factor"],
  DISABLE: ["two-factor", "disableTwoFactor"],
  ENABLE: ["two-factor", "enableTwoFactor"],
  GENERATE_BACKUP_CODES: ["two-factor", "generateBackupCodes"],
  VERIFY_BACKUP_CODE: ["two-factor", "verifyBackupCode"],
  VERIFY_TOTP: ["two-factor", "verifyTotp"],
} as const
