import * as zod from "zod"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"

const verifyBackupCode = zod.object({
  code: zod
    .string()
    .min(AUTH.LIMITS.backupCodeMinLength, { error: "backupCodeRequired" })
    .max(AUTH.LIMITS.backupCodeMaxLength, { error: "backupCodeMaxLength" }),
})

const verifyTotp = zod.object({
  code: zod
    .string()
    .min(AUTH.LIMITS.twoFactorCodeLength, { error: "twoFactorCodeRequired" })
    .max(AUTH.LIMITS.twoFactorCodeLength, { error: "twoFactorCodeLength" }),
})

export const twoFactorZodSchemas = {
  verifyBackupCode,
  verifyTotp,
}
