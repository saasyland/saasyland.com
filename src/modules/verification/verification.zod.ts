import * as zod from "zod"

import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"

const resetPasswordForm = zod.object({
  password: authZodSchemas.strictPassword,
})

const requestPasswordReset = authZodSchemas.emailForm.extend({
  redirectTo: authZodSchemas.callbackPath,
})

const resetPassword = resetPasswordForm.extend({
  token: authZodSchemas.linkToken,
})

const sendVerificationEmail = authZodSchemas.emailForm.extend({
  callbackURL: authZodSchemas.callbackPath,
})

export const verificationZodSchemas = {
  requestPasswordReset,
  resetPassword,
  resetPasswordForm,
  sendVerificationEmail,
}
