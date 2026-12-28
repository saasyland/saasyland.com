import * as zod from "zod"

import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"

import type { ColumnFields } from "~/src/modules/_core/types/column-fields"
import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"
import type { account } from "~/src/modules/account/account.schema"
import type { user } from "~/src/modules/user/user.schema"

const changeEmailForm = zod.object({
  newEmail: authZodSchemas.email,
})

const changeEmail = changeEmailForm.extend({
  callbackURL: authZodSchemas.callbackPath,
})

const passwordInput = zod.object({
  password: authZodSchemas.signInPassword,
} satisfies ColumnFields<typeof account>)

const setPassword = zod.object({
  newPassword: authZodSchemas.strictPassword,
})

const changePassword = setPassword.extend({
  currentPassword: authZodSchemas.signInPassword,
})

const unlinkAccount = zod.object({
  accountId: fieldsZodSchemas.id,
} satisfies ColumnFields<typeof account>)

const changeName = zod.object({
  name: authZodSchemas.name,
} satisfies ColumnFields<typeof user>)

const signInWithPassword = passwordInput.extend({
  email: authZodSchemas.email,
} satisfies ColumnFields<typeof user>)

const signUpWithPassword = changeName
  .extend({ email: authZodSchemas.email } satisfies ColumnFields<typeof user>)
  .extend({ password: authZodSchemas.strictPassword } satisfies ColumnFields<typeof account>)
  .extend({ callbackURL: authZodSchemas.callbackPath.optional() })

export const accountZodSchemas = {
  changeEmail,
  changeEmailForm,
  changeName,
  changePassword,
  passwordInput,
  setPassword,
  signInWithPassword,
  signUpWithPassword,
  unlinkAccount,
}
