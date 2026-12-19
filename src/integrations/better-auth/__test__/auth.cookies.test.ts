import { createCookieGetter, getSessionCookie } from "better-auth/cookies"
import { describe, expect, it } from "vite-plus/test"

import { AUTH_COOKIE_SECURITY, TWO_FACTOR_CHALLENGE } from "~/src/integrations/better-auth/auth.constants"
import { authCookieSecurity } from "~/src/integrations/better-auth/auth.cookies"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { DEPLOYED_HOSTS, ENVIRONMENT } from "~/src/modules/_core/constants/api"

import { APP_SLUG } from "~/src/presentation/branding"

const SESSION_TOKEN = `${APP_SLUG}.session_token`

const deployedCookie = createCookieGetter({
  ...auth.options,
  advanced: { ...auth.options.advanced, cookieSecurity: authCookieSecurity(ENVIRONMENT.PRODUCTION) },
})

const sessionCookieIn = (cookie: string): string | null =>
  getSessionCookie(new Headers({ cookie }), { cookiePrefix: APP_SLUG, cookieSecurity: AUTH_COOKIE_SECURITY.DEPLOYED })

describe("the auth cookies", () => {
  it.each([
    { mode: ENVIRONMENT.DEVELOPMENT, security: AUTH_COOKIE_SECURITY.LOCAL },
    { mode: ENVIRONMENT.TEST, security: AUTH_COOKIE_SECURITY.LOCAL },
    { mode: ENVIRONMENT.PREVIEW, security: AUTH_COOKIE_SECURITY.DEPLOYED },
    { mode: ENVIRONMENT.PRODUCTION, security: AUTH_COOKIE_SECURITY.DEPLOYED },
  ])("use the $security prefix in $mode builds", ({ mode, security }) => {
    expect(authCookieSecurity(mode)).toBe(security)
  })

  it("are named __Host- in a deployed build, Secure, on every path and without a domain, whatever a cookie asks for", () => {
    expect(deployedCookie("session_token")).toMatchObject({ attributes: { path: "/", secure: true }, name: `__Host-${SESSION_TOKEN}` })
    expect(
      deployedCookie(TWO_FACTOR_CHALLENGE.COOKIE, { domain: DEPLOYED_HOSTS[ENVIRONMENT.PRODUCTION], path: "/api", secure: false }),
    ).toStrictEqual({
      attributes: { domain: undefined, httpOnly: true, path: "/", sameSite: "lax", secure: true },
      name: `__Host-${APP_SLUG}.${TWO_FACTOR_CHALLENGE.COOKIE}`,
    })
  })

  it("count only the __Host- session cookie in a deployed build, so a cookie another host set under the bare or __Secure- name is ignored", () => {
    expect(sessionCookieIn(`${SESSION_TOKEN}=bare; __Secure-${SESSION_TOKEN}=secure`)).toBeNull()
    expect(sessionCookieIn(`${SESSION_TOKEN}=bare; __Host-${SESSION_TOKEN}=host`)).toBe("host")
  })

  it("cannot be shared across subdomains or set Secure a second way in a deployed build", () => {
    const deployed = { ...auth.options.advanced, cookieSecurity: AUTH_COOKIE_SECURITY.DEPLOYED }

    expect(() =>
      createCookieGetter({ ...auth.options, advanced: { ...deployed, crossSubDomainCookies: { domain: APP_SLUG, enabled: true } } }),
    ).toThrow('advanced.cookieSecurity "host" cannot be combined with crossSubDomainCookies.')
    expect(() => createCookieGetter({ ...auth.options, advanced: { ...deployed, useSecureCookies: true } })).toThrow(
      "Use either advanced.cookieSecurity or advanced.useSecureCookies, not both.",
    )
  })
})
