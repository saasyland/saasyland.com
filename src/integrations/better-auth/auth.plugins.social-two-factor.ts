import "@tanstack/react-start/server-only"

import type { BetterAuthPlugin } from "better-auth"
import { createAuthMiddleware } from "better-auth/api"
import { deleteSessionCookie } from "better-auth/cookies"
import { generateRandomString } from "better-auth/crypto"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"
import { localeOfPath, localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { TIME } from "~/src/modules/_core/constants/time"

import { ROUTES } from "~/src/routes"

const twoFactorPage = ({ baseURL, callbackURL }: { readonly baseURL: string; readonly callbackURL: string }): string => {
  const callback = new URL(callbackURL, baseURL)
  const locale = localeOfPath(callback.pathname)

  return `${localizePathname({ locale, pathname: ROUTES.AUTH.TWO_FACTOR })}${callback.search}`
}

const challengeSocialSignIn = createAuthMiddleware(async (ctx) => {
  const signedIn = authZodSchemas.twoFactorSignIn.safeParse(ctx.context.newSession)

  if (signedIn.success) {
    const { session, user } = signedIn.data
    deleteSessionCookie(ctx, true)
    await ctx.context.internalAdapter.deleteSession(session.token)
    ctx.context.setNewSession(ctx.context.session)

    const identifier = `${AUTH.TWO_FACTOR_CHALLENGE.PREFIX}${generateRandomString(AUTH.CHALLENGE_ID_LENGTH)}`
    const expiresAt = new Date(Date.now() + AUTH.TWO_FACTOR_CHALLENGE.SECONDS * TIME.MILLISECONDS_PER_SECOND)

    await ctx.context.internalAdapter.createVerificationValue({ expiresAt, identifier, value: user.id })

    await ctx.context.internalAdapter.createVerificationValue({
      expiresAt,
      identifier: `${AUTH.TWO_FACTOR_CHALLENGE.ATTEMPTS_PREFIX}${identifier}`,
      value: AUTH.TWO_FACTOR_CHALLENGE.NO_ATTEMPTS,
    })

    const cookie = ctx.context.createAuthCookie(AUTH.TWO_FACTOR_CHALLENGE.COOKIE, { maxAge: AUTH.TWO_FACTOR_CHALLENGE.SECONDS })
    await ctx.setSignedCookie(cookie.name, identifier, ctx.context.secret, cookie.attributes)

    const callbackURL = authZodSchemas.location.parse(ctx.context.responseHeaders?.get("location"))
    throw ctx.redirect(twoFactorPage({ baseURL: ctx.context.baseURL, callbackURL }))
  }
})

export const socialTwoFactorPlugin = () =>
  ({
    hooks: {
      after: [{ handler: challengeSocialSignIn, matcher: ({ path }) => Boolean(path?.startsWith(ROUTES.API.AUTH.CALLBACK)) }],
    },
    id: "social-two-factor",
  }) satisfies BetterAuthPlugin
