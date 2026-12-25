import "@tanstack/react-start/server-only"

import { env, waitUntil } from "cloudflare:workers"

import { polar, portal, webhooks } from "@polar-sh/better-auth"
import { betterAuth } from "better-auth"
import { drizzleAdapter } from "better-auth/adapters/drizzle"
import { lastLoginMethod } from "better-auth/plugins"
import { admin } from "better-auth/plugins/admin"
import { haveIBeenPwned } from "better-auth/plugins/haveibeenpwned"
import { twoFactor } from "better-auth/plugins/two-factor"
import { tanstackStartCookies } from "better-auth/tanstack-start"
import { v7 as uuidv7 } from "uuid"
import * as zod from "zod"

import { requestHostsForMode } from "~/src/platform/hosts"

import { DEFAULT_ROLE_CODE, ROLES, ROLE_VALUES, ac, hasPermission } from "~/src/integrations/better-auth/auth.access"
import { pageCallbackURL } from "~/src/integrations/better-auth/auth.callbacks"
import {
  AUTH_PROVIDER,
  EMAIL_LINK_LIFETIME_SECONDS,
  LAST_LOGIN_METHOD_COOKIE,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  SESSION_COOKIE_CACHE_SECONDS,
  TWO_FACTOR_CHALLENGE,
} from "~/src/integrations/better-auth/auth.constants"
import { authCookiesForMode } from "~/src/integrations/better-auth/auth.cookies"
import {
  applyRepeatedSignUp,
  challengeSocialSignIn,
  changesRole,
  endOtherSessionsOnTwoFactor,
  endSessionsAfterAdminPasswordReset,
  enforceInputPolicy,
  ignoreShortcutCookiesOnWrites,
  isWriteRequest,
  notifyPasswordChange,
  refuseOwnRoleChange,
  requireStaffTwoFactor,
  requireVerifiedEmail,
  restartUnconfirmedSignUp,
} from "~/src/integrations/better-auth/auth.hooks"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import * as schema from "~/src/integrations/drizzle-orm/drizzle.schemas"
import { polarCore } from "~/src/integrations/polar/polar.config"
import { updatePolarCustomerEmail } from "~/src/integrations/polar/polar.customers"
import { handlePolarEvent } from "~/src/integrations/polar/polar.webhooks"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { IP_ADDRESS_HEADER } from "~/src/modules/_core/constants/api"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"
import { requestCountry } from "~/src/modules/_core/utils/country"
import { sendChangeEmailConfirmationEmail } from "~/src/modules/account/use-cases/send-change-email-confirmation-email"
import { sendExistingAccountEmail } from "~/src/modules/account/use-cases/send-existing-account-email"
import { sendPasswordChangedEmail } from "~/src/modules/account/use-cases/send-password-changed-email"
import { auditLogPlugin } from "~/src/modules/audit-log/audit-log.plugin"
import { securityLogPlugin } from "~/src/modules/audit-log/audit-log.security"
import { invitationPlugin } from "~/src/modules/invitation/invitation.plugin"
import { revokeAccountLicense } from "~/src/modules/license/use-cases/revoke-account-license"
import { RATE_LIMITS } from "~/src/modules/rate-limit/rate-limit.constants"
import { consumeRateLimit } from "~/src/modules/rate-limit/rate-limit.limiter"
import { SESSION_LIFETIME } from "~/src/modules/session/session.constants"
import { capSessionExpiry } from "~/src/modules/session/session.utils"
import { sendDeleteAccountEmail } from "~/src/modules/user/use-cases/send-delete-account-email"
import { TIMEZONE_CODES } from "~/src/modules/user/user.constants"
import { sendResetPasswordEmail } from "~/src/modules/verification/use-cases/send-reset-password-email"
import { sendVerifyEmail } from "~/src/modules/verification/use-cases/send-verify-email"

import { logger } from "~/src/lib/logger"
import { attemptAsync } from "~/src/lib/result"

import { APP_NAME } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const FORM_CONTENT_TYPE = "application/x-www-form-urlencoded"
const RATE_LIMIT_KEY_PREFIX = "auth:"
const QUERY_VALUES = "\nparams: "
const UNNAMED_CALLBACK_URL = "/"

const NEW_PASSWORD_PATHS = [
  ROUTES.API.AUTH.ACCEPT_INVITATION,
  ROUTES.API.AUTH.ADMIN_CREATE_USER,
  ROUTES.API.AUTH.ADMIN_SET_USER_PASSWORD,
  ROUTES.API.AUTH.CHANGE_PASSWORD,
  ROUTES.API.AUTH.RESET_PASSWORD,
  ROUTES.API.AUTH.SET_PASSWORD,
  ROUTES.API.AUTH.SIGN_UP_EMAIL,
]

const signUpCallbackSchema = zod.object({ callbackURL: zod.string() })

const emailChanges = new WeakSet<object>()

const readSignUpCallbackURL = async (request: Request | undefined): Promise<string> => {
  if (request?.body) {
    const isForm = request.headers.get("content-type")?.toLowerCase().includes(FORM_CONTENT_TYPE) === true
    const body: unknown = isForm ? Object.fromEntries(await request.formData()) : await request.json()

    return signUpCallbackSchema.safeParse(body).data?.callbackURL ?? pageCallbackURL()
  }

  return pageCallbackURL()
}

const readVerificationCallbackURL = (verificationLink: string): string => {
  const callbackURL = new URL(verificationLink).searchParams.get("callbackURL")

  return callbackURL === null || callbackURL === UNNAMED_CALLBACK_URL ? pageCallbackURL() : callbackURL
}

const deliver = async (email: Promise<void>): Promise<void> => {
  const sent = await attemptAsync(() => email)

  if (sent.ok) {
    return
  }

  logger.error({ error: sent.error, event: LOG_EVENT.AUTH.EMAIL })
}

const sendInBackground = (email: Promise<void>): Promise<void> => {
  waitUntil(deliver(email))

  return Promise.resolve()
}

export const auth = betterAuth({
  account: {
    accountLinking: { allowDifferentEmails: true, enabled: true },
    encryptOAuthTokens: true,
  },
  advanced: {
    ...authCookiesForMode(import.meta.env.MODE),
    backgroundTasks: { handler: waitUntil },
    database: { generateId: () => uuidv7(), joins: true },
    ipAddress: { ipAddressHeaders: [IP_ADDRESS_HEADER] },
  },
  appName: APP_NAME,
  basePath: ROUTES.API.AUTH.BASE,
  baseURL: { allowedHosts: requestHostsForMode(import.meta.env.MODE) },
  database: drizzleAdapter(db, { provider: "sqlite", schema }),
  databaseHooks: {
    session: {
      create: {
        before: (session, context) => Promise.resolve({ data: { ...session, country: requestCountry(context?.headers) } }),
      },
      update: {
        before: (data, context) => Promise.resolve({ data: capSessionExpiry({ data, session: context?.context.session?.session }) }),
      },
    },
  },
  emailAndPassword: {
    enabled: true,
    maxPasswordLength: PASSWORD_MAX_LENGTH,
    minPasswordLength: PASSWORD_MIN_LENGTH,

    onExistingUserSignUp: async ({ user }, request) => {
      if (user.emailVerified) {
        await sendExistingAccountEmail({ callbackURL: await readSignUpCallbackURL(request), user })
      }
    },

    onPasswordReset: ({ user }) => sendInBackground(sendPasswordChangedEmail({ callbackURL: pageCallbackURL(), user })),
    requireEmailVerification: true,
    resetPasswordTokenExpiresIn: EMAIL_LINK_LIFETIME_SECONDS,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: sendResetPasswordEmail,
  },
  emailVerification: {
    autoSignInAfterVerification: true,
    expiresIn: EMAIL_LINK_LIFETIME_SECONDS,
    sendOnSignIn: true,
    sendOnSignUp: true,
    sendVerificationEmail: ({ token, url, user }) => sendVerifyEmail({ callbackURL: readVerificationCallbackURL(url), token, user }),
  },
  hooks: { before: enforceInputPolicy },
  logger: {
    log: (level, message, error: unknown) => {
      logger[level]({ details: { message: message.split(QUERY_VALUES, 1).join("") }, error, event: LOG_EVENT.AUTH.LIBRARY })
    },
  },
  onAPIError: { errorURL: ROUTES.AUTH.SIGN_IN, throw: true },
  plugins: [
    { hooks: { before: [{ handler: ignoreShortcutCookiesOnWrites, matcher: isWriteRequest }] }, id: "write-session" },
    admin({
      ac,
      adminRoles: ROLE_VALUES.filter((role) => hasPermission({ permission: { admin: ["access"] }, role })),
      defaultRole: DEFAULT_ROLE_CODE,
      roles: ROLES,
    }),
    twoFactor({ issuer: APP_NAME, twoFactorCookieMaxAge: TWO_FACTOR_CHALLENGE.SECONDS }),
    lastLoginMethod({ cookieName: LAST_LOGIN_METHOD_COOKIE }),
    {
      hooks: {
        after: [{ handler: challengeSocialSignIn, matcher: ({ path }) => path?.startsWith(ROUTES.API.AUTH.CALLBACK) === true }],
      },
      id: "social-two-factor",
    },
    {
      hooks: {
        after: [{ handler: endOtherSessionsOnTwoFactor, matcher: ({ path }) => path?.startsWith(ROUTES.API.AUTH.TWO_FACTOR) === true }],
      },
      id: "two-factor-sessions",
    },
    {
      hooks: {
        before: [
          {
            handler: requireStaffTwoFactor,

            matcher: ({ path }) =>
              path?.startsWith(ROUTES.API.AUTH.ADMIN_BASE) === true && path !== ROUTES.API.AUTH.ADMIN_STOP_IMPERSONATING,
          },
        ],
      },
      id: "staff-two-factor",
    },
    { hooks: { before: [{ handler: refuseOwnRoleChange, matcher: changesRole }] }, id: "admin-lockout" },
    invitationPlugin(),
    auditLogPlugin(),
    securityLogPlugin(),
    haveIBeenPwned({ paths: NEW_PASSWORD_PATHS }),
    {
      hooks: {
        before: [
          { handler: restartUnconfirmedSignUp, matcher: ({ path }) => path === ROUTES.API.AUTH.SIGN_UP_EMAIL },
          { handler: applyRepeatedSignUp, matcher: ({ path }) => `${ROUTES.API.AUTH.BASE}${path ?? ""}` === ROUTES.API.AUTH.VERIFY_EMAIL },
        ],
      },
      id: "unconfirmed-sign-up",
    },
    {
      hooks: {
        after: [
          { handler: notifyPasswordChange, matcher: ({ path }) => path === ROUTES.API.AUTH.CHANGE_PASSWORD },
          { handler: endSessionsAfterAdminPasswordReset, matcher: ({ path }) => path === ROUTES.API.AUTH.ADMIN_SET_USER_PASSWORD },
        ],
      },
      id: "password-change-notice",
    },
    {
      id: "license-retention",
      init: () => ({ options: { databaseHooks: { user: { delete: { before: ({ id }) => revokeAccountLicense(id) } } } } }),
    },
    {
      id: "polar-customer-email",

      init: () => ({
        options: {
          databaseHooks: {
            user: {
              update: {
                after: async (updated, context) => {
                  if (context && emailChanges.delete(context)) {
                    await context.context.runInBackgroundOrAwait(updatePolarCustomerEmail(updated))
                  }
                },

                before: (data, context) => {
                  if (context && typeof data.email === "string") {
                    emailChanges.add(context)
                  }

                  return Promise.resolve()
                },
              },
            },
          },
        },
      }),
    },
    polar({
      client: polarCore,
      use: [portal(), webhooks({ onPayload: handlePolarEvent, secret: env.POLAR_WEBHOOK_SECRET })],
    }),
    {
      hooks: {
        before: [
          {
            handler: requireVerifiedEmail,
            matcher: ({ path }) => path?.startsWith(ROUTES.API.AUTH.POLAR.CUSTOMER) === true,
          },
        ],
      },
      id: "polar-verified-customer",
    },
    tanstackStartCookies(),
  ],
  rateLimit: {
    customRules: {
      [ROUTES.API.AUTH.DELETE_USER]: RATE_LIMITS.SENSITIVE,
      [ROUTES.API.AUTH.GET_SESSION]: false,
      [ROUTES.API.AUTH.SIGN_OUT]: false,
      [ROUTES.API.AUTH.POLAR.WEBHOOKS]: false,
      [`${ROUTES.API.AUTH.POLAR.CUSTOMER}**`]: RATE_LIMITS.BILLING,
    },
    customStorage: {
      consume: (key, { max, window }) => consumeRateLimit({ key: `${RATE_LIMIT_KEY_PREFIX}${key}`, limit: max, windowSeconds: window }),
    },
    enabled: true,
  },
  secret: env.AUTH_SECRET,
  session: {
    additionalFields: {
      country: { input: false, required: false, type: "string" },
    },
    cookieCache: { enabled: true, maxAge: SESSION_COOKIE_CACHE_SECONDS },
    expiresIn: SESSION_LIFETIME.IDLE_SECONDS,
    freshAge: SESSION_LIFETIME.FRESH_SECONDS,
    updateAge: SESSION_LIFETIME.REFRESH_SECONDS,
  },
  socialProviders: {
    [AUTH_PROVIDER.GITHUB]: { clientId: env.AUTH_GITHUB_CLIENT_ID, clientSecret: env.AUTH_GITHUB_CLIENT_SECRET },
    [AUTH_PROVIDER.GOOGLE]: {
      clientId: env.AUTH_GOOGLE_CLIENT_ID,
      clientSecret: env.AUTH_GOOGLE_CLIENT_SECRET,
      disableIdTokenSignIn: true,
    },
  },
  user: {
    additionalFields: {
      timezone: {
        defaultValue: I18N.DEFAULT_TIMEZONE,
        input: true,
        required: false,
        type: [...TIMEZONE_CODES],
        validator: { input: zod.enum(TIMEZONE_CODES) },
      },
    },
    changeEmail: {
      enabled: true,
      sendChangeEmailConfirmation: sendChangeEmailConfirmationEmail,
      updateEmailWithoutVerification: true,
    },
    deleteUser: {
      deleteTokenExpiresIn: EMAIL_LINK_LIFETIME_SECONDS,
      enabled: true,
      sendDeleteAccountVerification: ({ token, url, user }) => sendDeleteAccountEmail({ token, url, user }),
    },
  },
  verification: { storeIdentifier: "hashed" },
})
