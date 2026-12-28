import { describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"

import { verificationZodSchemas } from "~/src/modules/verification/verification.zod"

describe("verification zod schemas", () => {
  it("accepts valid email on forgot password", () => {
    expect(authZodSchemas.emailForm.safeParse({ email: "user@example.com" }).success).toBe(true)
  })

  it("rejects invalid email on forgot password", () => {
    expect(authZodSchemas.emailForm.safeParse({ email: "invalid" }).success).toBe(false)
  })

  it("accepts a password of the minimum length on the reset password form, without a confirmation", () => {
    expect(verificationZodSchemas.resetPasswordForm.safeParse({ password: "a".repeat(AUTH.LIMITS.passwordMinLength) }).success).toBe(true)
  })

  it("rejects a password shorter than the minimum length on the reset password form", () => {
    expect(verificationZodSchemas.resetPasswordForm.safeParse({ password: "a".repeat(AUTH.LIMITS.passwordMinLength - 1) }).success).toBe(
      false,
    )
  })
})
