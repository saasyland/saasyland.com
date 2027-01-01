import "@tanstack/react-start/server-only"

import type { AuthContext, BetterAuthPlugin } from "better-auth"
import { createAuthMiddleware, createEmailVerificationToken } from "better-auth/api"
import { eq } from "drizzle-orm"

import { pageCallbackURL } from "~/src/integrations/better-auth/auth.callback-url"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import type { Auth } from "~/src/integrations/better-auth/auth.types"
import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { TIME } from "~/src/modules/_core/constants/time"
import { sendExistingAccountEmail } from "~/src/modules/account/use-cases/send-existing-account-email"
import { license } from "~/src/modules/license/license.schema"
import { order } from "~/src/modules/order/order.schema"
import { session } from "~/src/modules/session/session.schema"
import { subscription } from "~/src/modules/subscription/subscription.schema"
import type { User } from "~/src/modules/user/user.types"
import { sendRepeatedSignUpEmail } from "~/src/modules/verification/use-cases/send-repeated-sign-up-email"

import { ROUTES } from "~/src/routes"

const holdsNothing = async (userId: User["select"]["id"]): Promise<boolean> => {
  const holdings = await Promise.all([
    db.$count(license, eq(license.userId, userId)),
    db.$count(order, eq(order.userId, userId)),
    db.$count(session, eq(session.userId, userId)),
    db.$count(subscription, eq(subscription.userId, userId)),
  ])

  return holdings.every((held) => held === 0)
}

const sendLinkThatRepeatsSignUp = async ({
  callbackURL,
  context,
  signUp: { name, password },
  user,
}: {
  readonly callbackURL: string
  readonly context: AuthContext
  readonly signUp: Auth["signUp"]
  readonly user: Pick<User["select"], "email" | "id">
}): Promise<void> => {
  const token = await createEmailVerificationToken(context.secret, user.email, undefined, AUTH.EMAIL_LINK_LIFETIME_SECONDS, {
    jti: crypto.randomUUID(),
    userId: user.id,
  })
  const repeatedSignUp: Auth["repeatedSignUp"] = { name, password: await context.password.hash(password), userId: user.id }

  await context.internalAdapter.createVerificationValue({
    expiresAt: new Date(Date.now() + AUTH.EMAIL_LINK_LIFETIME_SECONDS * TIME.MILLISECONDS_PER_SECOND),
    identifier: `${AUTH.REPEATED_SIGN_UP_PREFIX}${token}`,
    value: JSON.stringify(repeatedSignUp),
  })
  await sendRepeatedSignUpEmail({ callbackURL, email: user.email, token })
}

const answerRepeatedSignUp = async ({
  context,
  existing,
  signUp,
}: {
  readonly context: AuthContext
  readonly existing: NonNullable<Awaited<ReturnType<AuthContext["internalAdapter"]["findUserByEmail"]>>>
  readonly signUp: Auth["signUp"]
}): Promise<void> => {
  const { user } = existing
  const callbackURL = signUp.callbackURL ?? pageCallbackURL()

  if (authZodSchemas.unconfirmedAccount.safeParse(existing).success && (await holdsNothing(user.id))) {
    await sendLinkThatRepeatsSignUp({ callbackURL, context, signUp, user })

    return
  }

  await sendExistingAccountEmail({ callbackURL, user })
}

const findExistingAccount = createAuthMiddleware(async ({ body, context }) => {
  const signUp = authZodSchemas.signUp.parse(body)
  const existing = await context.internalAdapter.findUserByEmail(signUp.email, { includeAccounts: true })

  if (existing) {
    await context.runInBackgroundOrAwait(answerRepeatedSignUp({ context, existing, signUp }))
  }
})

const applyRepeatedSignUp = createAuthMiddleware(async ({ context: { internalAdapter }, query }) => {
  const { token } = authZodSchemas.verifyEmailQuery.parse(query)
  const stored = await internalAdapter.consumeVerificationValue(`${AUTH.REPEATED_SIGN_UP_PREFIX}${token}`)

  if (stored) {
    const { name, password, userId } = authZodSchemas.repeatedSignUpValue.parse(stored.value)
    const [accounts, user] = await Promise.all([internalAdapter.findAccounts(userId), internalAdapter.findUserById(userId)])

    if (authZodSchemas.unconfirmedAccount.safeParse({ accounts, user }).success && (await holdsNothing(userId))) {
      await internalAdapter.updatePassword(userId, password)
      await internalAdapter.updateUser(userId, { name })
    }
  }
})

export const repeatedSignUpPlugin = () =>
  ({
    hooks: {
      before: [
        { handler: findExistingAccount, matcher: ({ path }) => path === ROUTES.API.AUTH.SIGN_UP_EMAIL },
        { handler: applyRepeatedSignUp, matcher: ({ path }) => `${ROUTES.API.AUTH.BASE}${path ?? ""}` === ROUTES.API.AUTH.VERIFY_EMAIL },
      ],
    },
    id: "repeated-sign-up",
  }) satisfies BetterAuthPlugin
