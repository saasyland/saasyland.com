import { describe, expect, it } from "vite-plus/test"

import { NAME_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "~/src/integrations/better-auth/auth.constraints"
import {
  callbackPathSchema,
  emailSchema,
  signInWithPasswordSchema,
  signUpWithPasswordSchema,
} from "~/src/integrations/better-auth/auth.zod"

describe("callback path schema", () => {
  it.each(["/app", "/pl-PL/app?tier=pro", "/auth/callback?redirect=%2Fapp"])("accepts the internal path %s", (path) => {
    expect(callbackPathSchema.safeParse(path).success).toBe(true)
  })

  it.each([
    "//evil.example",
    String.raw`/\evil.example`,
    "https://evil.example/app",
    "app",
    "",
    "/\t/evil.example",
    "/\n/evil.example",
    "/\r/evil.example",
    "/app\u0000",
    "/app\u007F",
    String.raw`/app\..\evil`,
  ])("rejects %j, which could leave the site once a URL parser drops or rereads its characters", (path) => {
    expect(callbackPathSchema.safeParse(path).success).toBe(false)
  })
})

describe("email schema component", () => {
  it("accepts valid email", () => {
    expect.hasAssertions()
    expect(emailSchema.safeParse("user@example.com").success).toBe(true)
  })

  it("rejects invalid email", () => {
    expect.hasAssertions()
    expect(emailSchema.safeParse("not-an-email").success).toBe(false)
  })
})

describe("sign up with password schema component", () => {
  const SIGN_UP = { email: "user@example.com", name: "User", password: "a".repeat(PASSWORD_MIN_LENGTH) }

  it("accepts any password of the minimum length, without composition rules", () => {
    expect(signUpWithPasswordSchema.safeParse(SIGN_UP).success).toBe(true)
  })

  it("rejects a password shorter than the minimum length with its translation key", () => {
    const result = signUpWithPasswordSchema.safeParse({ ...SIGN_UP, password: "Secret1!Ab" })

    expect(result.error?.issues.map(({ message }) => message)).toStrictEqual(["passwordMinLength"])
  })

  it("accepts a name of the maximum length and rejects a longer one", () => {
    expect(signUpWithPasswordSchema.safeParse({ ...SIGN_UP, name: "a".repeat(NAME_MAX_LENGTH) }).success).toBe(true)
    expect(signUpWithPasswordSchema.safeParse({ ...SIGN_UP, name: "a".repeat(NAME_MAX_LENGTH + 1) }).success).toBe(false)
  })
})

describe("sign in with password schema component", () => {
  it("accepts valid sign-in payload", () => {
    expect.hasAssertions()
    expect(
      signInWithPasswordSchema.safeParse({
        email: "user@example.com",
        password: "any-password",
      }).success,
    ).toBe(true)
  })

  it("rejects empty password", () => {
    expect.hasAssertions()
    expect(
      signInWithPasswordSchema.safeParse({
        email: "user@example.com",
        password: "",
      }).success,
    ).toBe(false)
  })

  it("rejects invalid email", () => {
    expect.hasAssertions()
    expect(
      signInWithPasswordSchema.safeParse({
        email: "not-an-email",
        password: "SecretPass1!",
      }).success,
    ).toBe(false)
  })
})
