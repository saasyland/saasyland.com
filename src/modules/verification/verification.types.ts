import type * as zod from "zod"

import type { User } from "~/src/modules/user/user.types"
import type { VERIFICATION } from "~/src/modules/verification/verification.constants"
import type { verification } from "~/src/modules/verification/verification.schema"
import type { verificationZodSchemas } from "~/src/modules/verification/verification.zod"

export interface Verification {
  select: typeof verification.$inferSelect
  insert: typeof verification.$inferInsert
  emailStatus: (typeof VERIFICATION.VERIFY_EMAIL_STATUS)[keyof typeof VERIFICATION.VERIFY_EMAIL_STATUS]
  requestPasswordReset: zod.input<typeof verificationZodSchemas.requestPasswordReset>
  resetPassword: zod.input<typeof verificationZodSchemas.resetPassword>
  resetPasswordForm: zod.input<typeof verificationZodSchemas.resetPasswordForm>
  sendVerificationEmail: zod.input<typeof verificationZodSchemas.sendVerificationEmail>
  confirmation: {
    readonly awaitsSignIn?: boolean
    readonly isUnconfirmed?: boolean
    readonly onConfirmed: () => void
  }
  resendOutcome:
    | { readonly email: User["select"]["email"]; readonly status: typeof VERIFICATION.RESEND.STATUS.SENT }
    | { readonly retryAt: Date; readonly status: typeof VERIFICATION.RESEND.STATUS.LIMITED }
    | { readonly status: typeof VERIFICATION.RESEND.STATUS.IDLE }
}
