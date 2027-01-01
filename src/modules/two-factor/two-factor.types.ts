import type * as zod from "zod"

import type { auth } from "~/src/integrations/better-auth/auth.server"

import type { TWO_FACTOR } from "~/src/modules/two-factor/two-factor.constants"
import type { twoFactor } from "~/src/modules/two-factor/two-factor.schema"
import type { twoFactorZodSchemas } from "~/src/modules/two-factor/two-factor.zod"

export interface TwoFactor {
  select: typeof twoFactor.$inferSelect
  insert: typeof twoFactor.$inferInsert
  setup: Extract<Awaited<ReturnType<typeof auth.api.enableTwoFactor>>, { method: typeof TWO_FACTOR.METHOD.TOTP }>

  intent: (typeof TWO_FACTOR.INTENT)[keyof typeof TWO_FACTOR.INTENT]
  verifyBackupCode: zod.input<typeof twoFactorZodSchemas.verifyBackupCode>
  verifyTotp: zod.input<typeof twoFactorZodSchemas.verifyTotp>
}
