import "@tanstack/react-start/server-only"

import { env, waitUntil } from "cloudflare:workers"

import { polar, portal, webhooks } from "@polar-sh/better-auth"
import { drizzleAdapter } from "better-auth/adapters/drizzle"
import { betterAuth } from "better-auth/minimal"
import { lastLoginMethod } from "better-auth/plugins"
import { admin } from "better-auth/plugins/admin"
import { haveIBeenPwned } from "better-auth/plugins/haveibeenpwned"
import { twoFactor } from "better-auth/plugins/two-factor"
import { tanstackStartCookies } from "better-auth/tanstack-start"
import { v7 as uuidv7 } from "uuid"

import { ROLES, ac, hasPermission } from "~/src/integrations/better-auth/auth.access"
import { verificationCallbackURL } from "~/src/integrations/better-auth/auth.callback-url"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { authLogger } from "~/src/integrations/better-auth/auth.logger"
import { adminLockoutPlugin } from "~/src/integrations/better-auth/auth.plugins.admin-lockout"
import { auditLogPlugin } from "~/src/integrations/better-auth/auth.plugins.audit-log"
import { inputPolicyPlugin } from "~/src/integrations/better-auth/auth.plugins.input-policy"
import { licenseRetentionPlugin } from "~/src/integrations/better-auth/auth.plugins.license-retention"
import { passwordChangePlugin } from "~/src/integrations/better-auth/auth.plugins.password-change"
import { repeatedSignUpPlugin } from "~/src/integrations/better-auth/auth.plugins.repeated-sign-up"
import { securityLogPlugin } from "~/src/integrations/better-auth/auth.plugins.security-log"
import { sessionRecordPlugin } from "~/src/integrations/better-auth/auth.plugins.session-record"
import { socialTwoFactorPlugin } from "~/src/integrations/better-auth/auth.plugins.social-two-factor"
import { staffTwoFactorPlugin } from "~/src/integrations/better-auth/auth.plugins.staff-two-factor"
import { twoFactorSessionsPlugin } from "~/src/integrations/better-auth/auth.plugins.two-factor-sessions"
import { verifiedCustomerPlugin } from "~/src/integrations/better-auth/auth.plugins.verified-customer"
import { writeSessionPlugin } from "~/src/integrations/better-auth/auth.plugins.write-session"
import { isLocalMode, requestHostsForMode, siteOriginForMode } from "~/src/integrations/cloudflare-workers/workers.hosts"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import * as schema from "~/src/integrations/drizzle-orm/drizzle.schemas"
import { polarCore } from "~/src/integrations/polar/polar.config"
import { updatePolarCustomerEmail } from "~/src/integrations/polar/polar.customers"
import { handlePolarEvent } from "~/src/integrations/polar/polar.webhooks"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { HTTP } from "~/src/modules/_core/constants/http"
import { TIMEZONES } from "~/src/modules/_core/constants/timezone"
import { sendChangeEmailConfirmationEmail } from "~/src/modules/account/use-cases/send-change-email-confirmation-email"
import { sendPasswordChangedEmail } from "~/src/modules/account/use-cases/send-password-changed-email"
import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"
import { consumeRateLimit } from "~/src/modules/rate-limit/rate-limit.server"
import { SESSION } from "~/src/modules/session/session.constants"
import { refuseAdminDeletion } from "~/src/modules/user/use-cases/refuse-admin-deletion"
import { sendDeleteAccountEmail } from "~/src/modules/user/use-cases/send-delete-account-email"
import { userZodSchemas } from "~/src/modules/user/user.zod"
import { sendResetPasswordEmail } from "~/src/modules/verification/use-cases/send-reset-password-email"
import { sendVerifyEmail } from "~/src/modules/verification/use-cases/send-verify-email"

import { APP_NAME } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

export const auth = betterAuth({
  account: {
    accountLinking: { allowDifferentEmails: true, enabled: true },
    encryptOAuthTokens: true,
  },
  advanced: {
    ...(isLocalMode(import.meta.env.MODE) ? AUTH.COOKIES.LOCAL : AUTH.COOKIES.DEPLOYED),
    backgroundTasks: { handler: waitUntil },
    database: { generateId: () => uuidv7(), joins: true },
    ipAddress: { ipAddressHeaders: [HTTP.HEADER.IP_ADDRESS] },
  },
  appName: APP_NAME,
  basePath: ROUTES.API.AUTH.BASE,
  baseURL: { allowedHosts: requestHostsForMode(import.meta.env.MODE), fallback: siteOriginForMode(import.meta.env.MODE) },
  database: drizzleAdapter(db, { provider: "sqlite", schema }),
  emailAndPassword: {
    enabled: true,
    maxPasswordLength: AUTH.LIMITS.passwordMaxLength,
    minPasswordLength: AUTH.LIMITS.passwordMinLength,

    onPasswordReset: async ({ user }): Promise<void> => {
      const { runInBackgroundOrAwait } = await auth.$context
      await runInBackgroundOrAwait(sendPasswordChangedEmail({ user }))
    },

    requireEmailVerification: true,
    resetPasswordTokenExpiresIn: AUTH.EMAIL_LINK_LIFETIME_SECONDS,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: sendResetPasswordEmail,
  },
  emailVerification: {
    afterEmailVerification: updatePolarCustomerEmail,
    autoSignInAfterVerification: true,
    expiresIn: AUTH.EMAIL_LINK_LIFETIME_SECONDS,
    sendOnSignIn: true,
    sendOnSignUp: true,
    sendVerificationEmail: ({ token, url, user }) => sendVerifyEmail({ callbackURL: verificationCallbackURL(url), token, user }),
  },
  logger: authLogger,
  onAPIError: { errorURL: ROUTES.AUTH.SIGN_IN, throw: true },
  plugins: [
    inputPolicyPlugin(),
    writeSessionPlugin(),
    sessionRecordPlugin(),
    admin({
      ac,
      adminRoles: AUTH.ROLES.filter((role) => hasPermission({ permission: { admin: ["access"] }, role })),
      defaultRole: AUTH.DEFAULT_ROLE,
      roles: ROLES,
    }),
    twoFactor({ issuer: APP_NAME, trustDeviceMaxAge: 0, twoFactorCookieMaxAge: AUTH.TWO_FACTOR_CHALLENGE.SECONDS }),
    lastLoginMethod({ cookieName: AUTH.LAST_LOGIN_METHOD_COOKIE }),
    socialTwoFactorPlugin(),
    twoFactorSessionsPlugin(),
    staffTwoFactorPlugin(),
    adminLockoutPlugin(),
    auditLogPlugin(),
    securityLogPlugin(),
    haveIBeenPwned({ paths: [...AUTH.NEW_PASSWORD_PATHS] }),
    repeatedSignUpPlugin(),
    passwordChangePlugin(),
    licenseRetentionPlugin(),
    polar({
      client: polarCore,
      use: [portal(), webhooks({ onPayload: handlePolarEvent, secret: env.POLAR_WEBHOOK_SECRET })],
    }),
    verifiedCustomerPlugin(),
    tanstackStartCookies(),
  ],
  rateLimit: {
    customRules: {
      [ROUTES.API.AUTH.ADMIN_SET_USER_PASSWORD]: RATE_LIMIT.LIMITS.SENSITIVE,
      [ROUTES.API.AUTH.CHANGE_EMAIL]: RATE_LIMIT.LIMITS.SENSITIVE,
      [ROUTES.API.AUTH.CHANGE_PASSWORD]: RATE_LIMIT.LIMITS.SENSITIVE,
      [ROUTES.API.AUTH.DELETE_USER]: RATE_LIMIT.LIMITS.SENSITIVE,
      [ROUTES.API.AUTH.GET_SESSION]: false,
      [ROUTES.API.AUTH.POLAR.WEBHOOKS]: false,
      [ROUTES.API.AUTH.REQUEST_PASSWORD_RESET]: RATE_LIMIT.LIMITS.SENSITIVE,
      [ROUTES.API.AUTH.RESET_PASSWORD]: RATE_LIMIT.LIMITS.TOKEN,
      [ROUTES.API.AUTH.SEND_VERIFICATION_EMAIL]: RATE_LIMIT.LIMITS.SENSITIVE,
      [ROUTES.API.AUTH.SIGN_OUT]: false,
      [ROUTES.API.AUTH.SIGN_UP_EMAIL]: RATE_LIMIT.LIMITS.SENSITIVE,
      [ROUTES.API.AUTH.TWO_FACTOR_DISABLE]: RATE_LIMIT.LIMITS.SENSITIVE,
      [ROUTES.API.AUTH.TWO_FACTOR_ENABLE]: RATE_LIMIT.LIMITS.SENSITIVE,
      [ROUTES.API.AUTH.TWO_FACTOR_GENERATE_BACKUP_CODES]: RATE_LIMIT.LIMITS.SENSITIVE,
      [ROUTES.API.AUTH.TWO_FACTOR_VERIFY_BACKUP_CODE]: RATE_LIMIT.LIMITS.SENSITIVE,
      [ROUTES.API.AUTH.TWO_FACTOR_VERIFY_TOTP]: RATE_LIMIT.LIMITS.SENSITIVE,
      [ROUTES.API.AUTH.UNLINK_ACCOUNT]: RATE_LIMIT.LIMITS.SENSITIVE,
      [`${ROUTES.API.AUTH.POLAR.CUSTOMER}**`]: RATE_LIMIT.LIMITS.BILLING,
    },
    customStorage: {
      consume: (key, { max, window }) =>
        consumeRateLimit({ key: `${AUTH.RATE_LIMIT_KEY_PREFIX}${key}`, limit: max, windowSeconds: window }),
    },
    enabled: true,
  },
  secret: env.AUTH_SECRET,
  session: {
    additionalFields: {
      country: { input: false, required: false, type: "string" },
    },
    cookieCache: { enabled: true, maxAge: AUTH.SESSION.COOKIE_CACHE_SECONDS },
    expiresIn: SESSION.LIFETIME.IDLE_SECONDS,
    freshAge: SESSION.LIFETIME.FRESH_SECONDS,
    updateAge: SESSION.LIFETIME.REFRESH_SECONDS,
  },
  socialProviders: {
    [AUTH.PROVIDER.GITHUB]: { clientId: env.AUTH_GITHUB_CLIENT_ID, clientSecret: env.AUTH_GITHUB_CLIENT_SECRET },
    [AUTH.PROVIDER.GOOGLE]: {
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
        type: TIMEZONES.map(({ iana }) => iana),
        validator: { input: userZodSchemas.updatePreferences.shape.timezone },
      },
    },
    changeEmail: {
      enabled: true,
      sendChangeEmailConfirmation: sendChangeEmailConfirmationEmail,
      updateEmailWithoutVerification: true,
    },
    deleteUser: {
      beforeDelete: refuseAdminDeletion,
      deleteTokenExpiresIn: AUTH.EMAIL_LINK_LIFETIME_SECONDS,
      enabled: true,
      sendDeleteAccountVerification: ({ token, url, user }) => sendDeleteAccountEmail({ token, url, user }),
    },
  },
  verification: { storeIdentifier: "hashed" },
})
