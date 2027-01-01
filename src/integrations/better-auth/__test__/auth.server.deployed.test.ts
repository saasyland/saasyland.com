import { createCookieGetter, getCookies, getSessionCookie } from "better-auth/cookies"
import { describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { APP_SLUG } from "~/src/presentation/branding"

vi.hoisted(() => vi.stubEnv("MODE", "production"))

const SESSION_TOKEN = `${APP_SLUG}.session_token`

const cookies = [
  ...Object.values(getCookies(auth.options)),
  createCookieGetter(auth.options)(AUTH.TWO_FACTOR_CHALLENGE.COOKIE, { maxAge: AUTH.TWO_FACTOR_CHALLENGE.SECONDS }),
]

const sessionCookieIn = (cookie: string): string | null =>
  getSessionCookie(new Headers({ cookie }), { cookiePrefix: auth.options.advanced.cookiePrefix })

describe("the auth cookies of a deployed build", () => {
  it.each(cookies)("meet the browser's rules for a __Host- name: $name", ({ attributes, name }) => {
    expect(name).toMatch(new RegExp(`^__Host-${APP_SLUG}\\.`, "u"))
    expect(attributes).toMatchObject({ httpOnly: true, path: "/", sameSite: "lax", secure: true })
    expect(attributes).not.toHaveProperty("domain")
  })

  it("count only the __Host- session cookie, so a cookie another host set under the bare or __Secure- name is ignored", () => {
    expect(sessionCookieIn(`${SESSION_TOKEN}=bare; __Secure-${SESSION_TOKEN}=secure`)).toBeNull()
    expect(sessionCookieIn(`${SESSION_TOKEN}=bare; __Host-${SESSION_TOKEN}=host`)).toBe("host")
  })
})
