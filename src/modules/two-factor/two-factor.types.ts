import type * as zod from "zod"

import type { TWO_FACTOR } from "~/src/modules/two-factor/two-factor.constants"
import type { twoFactor } from "~/src/modules/two-factor/two-factor.schema"
import type { twoFactorZodSchemas } from "~/src/modules/two-factor/two-factor.zod"
import type { enableTwoFactor } from "~/src/modules/two-factor/use-cases/enable-two-factor"

export interface TwoFactor {
  select: typeof twoFactor.$inferSelect
  insert: typeof twoFactor.$inferInsert
  setup: Extract<Awaited<ReturnType<typeof enableTwoFactor>>, { method: typeof TWO_FACTOR.METHOD.TOTP }>

  intent: (typeof TWO_FACTOR.INTENT)[keyof typeof TWO_FACTOR.INTENT]
  verifyBackupCode: zod.input<typeof twoFactorZodSchemas.verifyBackupCode>
  verifyTotp: zod.input<typeof twoFactorZodSchemas.verifyTotp>
}
