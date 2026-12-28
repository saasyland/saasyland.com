import * as zod from "zod"

import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"

import { ZOD_FIELDS } from "~/src/modules/_core/constants/zod-fields"
import type { ColumnFields } from "~/src/modules/_core/types/column-fields"
import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"
import { WITHDRAWAL } from "~/src/modules/withdrawal/withdrawal.constants"
import type { withdrawal } from "~/src/modules/withdrawal/withdrawal.schema"

const withdrawalForm = zod.object({
  email: authZodSchemas.email,
  name: zod.string().trim().pipe(authZodSchemas.name),
  reference: zod
    .string()
    .trim()
    .min(ZOD_FIELDS.MIN_LENGTH, { error: "referenceRequired" })
    .max(WITHDRAWAL.LIMITS.referenceMaxLength, { error: "referenceMaxLength" }),
} satisfies ColumnFields<typeof withdrawal>)

const submitWithdrawal = withdrawalForm.extend({ locale: fieldsZodSchemas.locale } satisfies ColumnFields<typeof withdrawal>)

export const withdrawalZodSchemas = {
  submitWithdrawal,
  withdrawalForm,
}
