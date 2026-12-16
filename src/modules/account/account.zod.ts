import * as zod from "zod"

import {
  callbackPathSchema,
  emailSchema,
  nameSchema,
  signInPasswordSchema,
  signUpWithPasswordSchema,
  strictPasswordSchema,
} from "~/src/integrations/better-auth/auth.zod"

import { idField } from "~/src/modules/_core/utils/zod-fields"

const changeEmail = zod.object({
  callbackURL: callbackPathSchema,
  newEmail: emailSchema,
})

const changePassword = zod.object({
  currentPassword: signInPasswordSchema,
  newPassword: strictPasswordSchema,
})

const setPassword = zod.object({
  newPassword: strictPasswordSchema,
})

const unlinkAccount = zod.object({
  accountId: idField,
})

const changeName = zod.object({
  name: nameSchema,
})

export const accountZodSchemas = {
  changeEmail,
  changeName,
  changePassword,
  setPassword,
  signUpWithPassword: signUpWithPasswordSchema,
  unlinkAccount,
}
