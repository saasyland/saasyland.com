import * as zod from "zod"

import { emailSchema, strictPasswordSchema } from "~/src/integrations/better-auth/auth.zod"

import { MIN_FIELD_LENGTH } from "~/src/modules/_core/constants/zod-fields"

const forgotPassword = zod.object({
  email: emailSchema,
})

const resetPasswordForm = zod.object({
  password: strictPasswordSchema,
})

const tokenField = zod.string().min(MIN_FIELD_LENGTH, { error: "tokenRequired" })

const redirectToField = zod.string().min(MIN_FIELD_LENGTH, { error: "redirectToRequired" })

const requestPasswordReset = forgotPassword.extend({
  redirectTo: redirectToField,
})

const resetPassword = resetPasswordForm.extend({
  token: tokenField,
})

const sendVerificationEmail = zod.object({
  callbackURL: redirectToField,
  email: emailSchema,
})

export const verificationZodSchemas = {
  forgotPassword,
  requestPasswordReset,
  resetPassword,
  resetPasswordForm,
  sendVerificationEmail,
}
