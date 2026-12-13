import "@tanstack/react-start/server-only"

import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api"
import { setSessionCookie } from "better-auth/cookies"
import * as zod from "zod"

import { lacksStaffTwoFactor } from "~/src/integrations/better-auth/auth.access"
import { pageCallbackURL } from "~/src/integrations/better-auth/auth.callbacks"
import { emailSchema, imageUrlSchema, nameSchema, strictPasswordSchema } from "~/src/integrations/better-auth/auth.zod"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { sendPasswordChangedEmail } from "~/src/modules/account/use-cases/send-password-changed-email"

import { ROUTES } from "~/src/routes"

const passwordChange = zod.object({ newPassword: strictPasswordSchema })

const INPUT_POLICY: Readonly<Record<string, zod.ZodType>> = {
  [ROUTES.API.AUTH.ADMIN_CREATE_USER]: zod.object({ email: emailSchema, name: nameSchema, password: strictPasswordSchema }),
  [ROUTES.API.AUTH.ADMIN_SET_USER_PASSWORD]: passwordChange,
  [ROUTES.API.AUTH.ADMIN_UPDATE_USER]: zod.object({
    data: zod.object({ email: emailSchema.optional(), image: imageUrlSchema.nullish(), name: nameSchema.optional() }),
  }),
  [ROUTES.API.AUTH.CHANGE_EMAIL]: zod.object({ newEmail: emailSchema }),
  [ROUTES.API.AUTH.CHANGE_PASSWORD]: passwordChange,
  [ROUTES.API.AUTH.RESET_PASSWORD]: passwordChange,
  [ROUTES.API.AUTH.SET_PASSWORD]: passwordChange,
  [ROUTES.API.AUTH.SIGN_UP_EMAIL]: zod.object({
    email: emailSchema,
    image: imageUrlSchema.optional(),
    name: nameSchema,
    password: strictPasswordSchema,
  }),
  [ROUTES.API.AUTH.UPDATE_USER]: zod.object({ image: imageUrlSchema.nullish(), name: nameSchema.optional() }),
}

const staffSessionSchema = zod.object({ user: zod.object({ role: zod.string().nullish(), twoFactorEnabled: zod.boolean().nullish() }) })

const signUpResponseSchema = zod.object({ user: zod.object({ id: zod.string() }) })

const passwordChangeResponseSchema = zod.object({ user: zod.object({ email: zod.string(), name: zod.string() }) })

const adminPasswordResetSchema = zod.object({ userId: zod.string() })

const adminPasswordResetResponseSchema = zod.object({ status: zod.literal(true) })

export const enforceInputPolicy = createAuthMiddleware(async ({ body, path }) => {
  const result = await INPUT_POLICY[path]?.safeParseAsync(body)

  if (result?.success === false) {
    throw APIError.from("BAD_REQUEST", { code: "VALIDATION_ERROR", message: "The request does not meet the input policy" })
  }
})

export const signInNewAccount = createAuthMiddleware(async (ctx) => {
  if (ctx.path !== ROUTES.API.AUTH.SIGN_UP_EMAIL) {
    return
  }

  const response = signUpResponseSchema.safeParse(ctx.context.returned)

  if (!response.success) {
    return
  }

  const created = await ctx.context.internalAdapter.findUserById(response.data.user.id)

  if (created === null) {
    return
  }

  const session = await ctx.context.internalAdapter.createSession(created.id)
  await setSessionCookie(ctx, { session, user: created })
})

export const isWriteRequest = ({ request }: { readonly request?: Request | undefined }): boolean =>
  request !== undefined && request.method !== "GET"

const COOKIE_SEPARATOR = /;\s*/u

export const ignoreCookieCacheOnWrites = createAuthMiddleware((ctx) => {
  const { name } = ctx.context.authCookies.sessionData
  const headers = new Headers(ctx.headers)
  const cookies = headers.get("cookie")?.split(COOKIE_SEPARATOR) ?? []
  const kept = cookies.filter((cookie) => !cookie.startsWith(`${name}=`) && !cookie.startsWith(`${name}.`))

  if (kept.length < cookies.length) {
    headers.set("cookie", kept.join("; "))
  }

  return Promise.resolve({ context: { headers } })
})

export const requireStaffTwoFactor = createAuthMiddleware(async (ctx) => {
  const session = staffSessionSchema.safeParse(await getSessionFromCtx(ctx, { disableCookieCache: true }))

  if (session.success && lacksStaffTwoFactor(session.data.user)) {
    throw APIError.from("FORBIDDEN", {
      code: ERROR_CODES.TWO_FACTOR_REQUIRED,
      message: "Turn on two-factor authentication before you use the admin console",
    })
  }
})

export const requireVerifiedEmail = createAuthMiddleware(async (ctx) => {
  const session = await getSessionFromCtx(ctx, { disableCookieCache: isWriteRequest(ctx) })

  if (session?.user.emailVerified === false) {
    throw APIError.from("FORBIDDEN", { code: "EMAIL_NOT_VERIFIED", message: "Confirm the email address of this account first" })
  }
})

interface PasswordChangeRecipient {
  readonly email: string
  readonly name: string
}

const adminResetCallbackURL = (): string => ROUTES.AUTH.CALLBACK

const sendPasswordChangeNotice = async (recipient: PasswordChangeRecipient, callbackURL = pageCallbackURL): Promise<void> => {
  try {
    await sendPasswordChangedEmail({ callbackURL: callbackURL(), user: recipient })
  } catch (error) {
    console.error("[email] the password change notice could not be sent", error)
  }
}

export const notifyPasswordChange = createAuthMiddleware(async (ctx) => {
  const response = passwordChangeResponseSchema.safeParse(ctx.context.returned)

  if (!response.success) {
    return
  }

  await ctx.context.runInBackgroundOrAwait(sendPasswordChangeNotice(response.data.user))
})

export const endSessionsAfterAdminPasswordReset = createAuthMiddleware(async (ctx) => {
  const reset = adminPasswordResetSchema.safeParse(ctx.body)

  if (!reset.success || !adminPasswordResetResponseSchema.safeParse(ctx.context.returned).success) {
    return
  }

  const target = await ctx.context.internalAdapter.findUserById(reset.data.userId)

  if (target === null) {
    return
  }

  await ctx.context.internalAdapter.deleteUserSessions(target.id)
  await ctx.context.runInBackgroundOrAwait(sendPasswordChangeNotice(target, adminResetCallbackURL))
})
