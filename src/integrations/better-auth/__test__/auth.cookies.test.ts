import { createCookieGetter, getCookies, getSessionCookie } from "better-auth/cookies"
import { describe, expect, it } from "vite-plus/test"

import { AUTH_COOKIES, TWO_FACTOR_CHALLENGE } from "~/src/integrations/better-auth/auth.constants"
import { authCookiesForMode } from "~/src/integrations/better-auth/auth.cookies"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"

import { APP_SLUG } from "~/src/presentation/branding"

const SESSION_TOKEN = `${APP_SLUG}.session_token`

const deployedOptions = { ...auth.options, advanced: { ...auth.options.advanced, ...AUTH_COOKIES.DEPLOYED } }

const deployedCookies = [
  ...Object.values(getCookies(deployedOptions)),
  createCookieGetter(deployedOptions)(TWO_FACTOR_CHALLENGE.COOKIE, { maxAge: TWO_FACTOR_CHALLENGE.SECONDS }),
]

const sessionCookieIn = (cookie: string): string | null =>
  getSessionCookie(new Headers({ cookie }), { cookiePrefix: AUTH_COOKIES.DEPLOYED.cookiePrefix })

describe("the auth cookies", () => {
  it.each([
    { cookies: AUTH_COOKIES.LOCAL, mode: ENVIRONMENT.DEVELOPMENT },
    { cookies: AUTH_COOKIES.LOCAL, mode: ENVIRONMENT.TEST },
    { cookies: AUTH_COOKIES.DEPLOYED, mode: ENVIRONMENT.PREVIEW },
    { cookies: AUTH_COOKIES.DEPLOYED, mode: ENVIRONMENT.PRODUCTION },
  ])("take the prefix $cookies.cookiePrefix in $mode builds", ({ cookies, mode }) => {
    expect(authCookiesForMode(mode)).toBe(cookies)
  })

  it.each(deployedCookies)("meet the browser's rules for a __Host- name in a deployed build: $name", ({ attributes, name }) => {
    expect(name).toMatch(new RegExp(`^__Host-${APP_SLUG}\\.`, "u"))
    expect(attributes).toMatchObject({ httpOnly: true, path: "/", sameSite: "lax", secure: true })
    expect(attributes).not.toHaveProperty("domain")
  })

  it("count only the __Host- session cookie in a deployed build, so a cookie another host set under the bare or __Secure- name is ignored", () => {
    expect(sessionCookieIn(`${SESSION_TOKEN}=bare; __Secure-${SESSION_TOKEN}=secure`)).toBeNull()
    expect(sessionCookieIn(`${SESSION_TOKEN}=bare; __Host-${SESSION_TOKEN}=host`)).toBe("host")
  })
})
