import * as zod from "zod"

import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"

const verifyBackupCode = zod.object({
  code: authZodSchemas.backupCode,
})

const verifyTotp = zod.object({
  code: authZodSchemas.twoFactorCode,
})

export const twoFactorZodSchemas = {
  verifyBackupCode,
  verifyTotp,
}
