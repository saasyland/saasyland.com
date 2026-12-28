import * as zod from "zod"

import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"

import { ZOD_FIELDS } from "~/src/modules/_core/constants/zod-fields"

const resetPasswordForm = zod.object({
  password: authZodSchemas.strictPassword,
})

const redirectToField = zod.string().min(ZOD_FIELDS.MIN_LENGTH, { error: "redirectToRequired" })

const requestPasswordReset = authZodSchemas.emailForm.extend({
  redirectTo: redirectToField,
})

const resetPassword = resetPasswordForm.extend({
  token: zod.string().min(ZOD_FIELDS.MIN_LENGTH, { error: "tokenRequired" }),
})

const sendVerificationEmail = authZodSchemas.emailForm.extend({
  callbackURL: redirectToField,
})

export const verificationZodSchemas = {
  requestPasswordReset,
  resetPassword,
  resetPasswordForm,
  sendVerificationEmail,
}
