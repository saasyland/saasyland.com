import { describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { accountZodSchemas } from "~/src/modules/account/account.zod"

describe("account zod schemas", () => {
  it.each([{}, { callbackURL: "https://example.com/pl-PL/app" }, { callbackURL: "//example.com/pl-PL/app" }])(
    "rejects a change email request that does not name the internal page it started on: %j",
    (request) => {
      expect(accountZodSchemas.changeEmail.safeParse({ ...request, newEmail: "ada@example.com" }).success).toBe(false)
    },
  )

  it("accepts a new password of the minimum length on the change password request, without a confirmation", () => {
    expect(
      accountZodSchemas.changePassword.safeParse({ currentPassword: "OldSecret1!", newPassword: "a".repeat(AUTH.LIMITS.passwordMinLength) })
        .success,
    ).toBe(true)
  })

  it("rejects a new password shorter than the minimum length on the change password request", () => {
    expect(
      accountZodSchemas.changePassword.safeParse({
        currentPassword: "OldSecret1!",
        newPassword: "a".repeat(AUTH.LIMITS.passwordMinLength - 1),
      }).success,
    ).toBe(false)
  })
})

describe("account security schemas", () => {
  it.each([
    [{ newPassword: "a".repeat(AUTH.LIMITS.passwordMinLength) }, true],
    [{ newPassword: "a".repeat(AUTH.LIMITS.passwordMinLength - 1) }, false],
  ])("checks the length of a password an account adds: %j", (input, isValid) => {
    expect(accountZodSchemas.setPassword.safeParse(input).success).toBe(isValid)
  })

  it.each([
    [{ accountId: "01900000-0000-7000-8000-0000000000a1" }, true],
    [{ accountId: "" }, false],
    [{}, false],
  ])("needs the row ID of the account to disconnect: %j", (input, isValid) => {
    expect(accountZodSchemas.unlinkAccount.safeParse(input).success).toBe(isValid)
  })

  it("accepts a password that is not empty", () => {
    expect(accountZodSchemas.passwordInput.safeParse({ password: "SecretPass1!" }).success).toBe(true)
  })

  it("rejects an empty password", () => {
    expect(accountZodSchemas.passwordInput.safeParse({ password: "" }).success).toBe(false)
  })
})

describe("sign up with password schema", () => {
  const SIGN_UP = { email: "user@example.com", name: "User", password: "a".repeat(AUTH.LIMITS.passwordMinLength) }

  it("accepts any password of the minimum length, without composition rules", () => {
    expect(accountZodSchemas.signUpWithPassword.safeParse(SIGN_UP).success).toBe(true)
  })

  it("rejects a password shorter than the minimum length with its translation key", () => {
    const result = accountZodSchemas.signUpWithPassword.safeParse({ ...SIGN_UP, password: "Secret1!Ab" })

    expect(result.error?.issues.map(({ message }) => message)).toStrictEqual(["passwordMinLength"])
  })

  it("accepts a name of the maximum length and rejects a longer one", () => {
    expect(accountZodSchemas.signUpWithPassword.safeParse({ ...SIGN_UP, name: "a".repeat(AUTH.LIMITS.nameMaxLength) }).success).toBe(true)
    expect(accountZodSchemas.signUpWithPassword.safeParse({ ...SIGN_UP, name: "a".repeat(AUTH.LIMITS.nameMaxLength + 1) }).success).toBe(
      false,
    )
  })
})

describe("sign in with password schema", () => {
  it("accepts valid sign-in payload", () => {
    expect(
      accountZodSchemas.signInWithPassword.safeParse({
        email: "user@example.com",
        password: "any-password",
      }).success,
    ).toBe(true)
  })

  it("rejects empty password", () => {
    expect(
      accountZodSchemas.signInWithPassword.safeParse({
        email: "user@example.com",
        password: "",
      }).success,
    ).toBe(false)
  })

  it("rejects invalid email", () => {
    expect(
      accountZodSchemas.signInWithPassword.safeParse({
        email: "not-an-email",
        password: "SecretPass1!",
      }).success,
    ).toBe(false)
  })
})
