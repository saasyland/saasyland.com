import { describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"

import { ROUTES } from "~/src/routes"

describe("callback path schema", () => {
  it.each([ROUTES.APP.INDEX, "/pl-PL/app?tier=pro", "/auth/callback?redirect=%2Fapp"])("accepts the internal path %s", (path) => {
    expect(authZodSchemas.callbackPath.safeParse(path).success).toBe(true)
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
    expect(authZodSchemas.callbackPath.safeParse(path).success).toBe(false)
  })
})

const PROVIDER_EMAIL = "sales&support@example.com"

describe("email schema component", () => {
  it("accepts valid email", () => {
    expect(authZodSchemas.email.safeParse("user@example.com").success).toBe(true)
  })

  it("rejects invalid email", () => {
    expect(authZodSchemas.email.safeParse("not-an-email").success).toBe(false)
  })

  it("reads every address an account can hold, also one from Google or GitHub that the forms refuse", () => {
    expect(authZodSchemas.email.safeParse(PROVIDER_EMAIL).success).toBe(false)
    expect(authZodSchemas.accountEmail.safeParse(PROVIDER_EMAIL).success).toBe(true)
    expect(authZodSchemas.accountEmail.safeParse("not-an-email").success).toBe(false)
  })
})

const plainHttp = (url: string): string => Object.assign(new URL(url), { protocol: "http" }).href

describe("image URL schema", () => {
  const GITHUB_AVATAR = "https://avatars.githubusercontent.com/u/1?v=4"

  it.each([GITHUB_AVATAR, "https://lh3.googleusercontent.com/a/ACg8ocJ=s96-c"])("accepts the avatar %s from a sign-in provider", (url) => {
    expect(authZodSchemas.imageUrl.safeParse(url).success).toBe(true)
  })

  it.each([
    plainHttp(GITHUB_AVATAR),
    "https://tracker.example.test/pixel.gif",
    "https://avatars.githubusercontent.com.tracker.example.test/u/1",
    "https://avatars.githubusercontent.com@tracker.example.test/u/1",
    "data:image/gif;base64,R0lGODlhAQABAAAAACw=",
    "/u/1",
    `${GITHUB_AVATAR}&${"i".repeat(AUTH.IMAGE_URL_MAX_LENGTH)}`,
  ])("refuses %s", (url) => {
    expect(authZodSchemas.imageUrl.safeParse(url).success).toBe(false)
  })
})
