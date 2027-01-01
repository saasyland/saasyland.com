import { APP_STATEMENTS, ROLES } from "~/src/integrations/better-auth/auth.access"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { TIME } from "~/src/modules/_core/constants/time"
import { SESSION } from "~/src/modules/session/session.constants"
import { VERIFICATION } from "~/src/modules/verification/verification.constants"

import { uncheckedStatements } from "~/src/lib/docs/repository-facts"

import { moduleTables } from "~/.source/repository-facts/tables"
import { ROUTES } from "~/src/routes"

export const ACCOUNT_FACTS = {
  backupCodeMaxLength: AUTH.LIMITS.backupCodeMaxLength,
  backupCodeMinLength: AUTH.LIMITS.backupCodeMinLength,
  declaredEmailColumnLength: AUTH.DECLARED_COLUMN_LENGTH.EMAIL,
  declaredNameColumnLength: AUTH.DECLARED_COLUMN_LENGTH.NAME,
  editorStatements: Object.keys(ROLES[AUTH.ROLE.EDITOR].statements),
  emailLinkHours: AUTH.EMAIL_LINK_LIFETIME_HOURS,
  emailMaxLength: AUTH.LIMITS.emailMaxLength,
  nameMaxLength: AUTH.LIMITS.nameMaxLength,
  oauthCallbackPath: `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.CALLBACK}/<provider>`,
  oauthCallbackPaths: AUTH.OAUTH.PROVIDERS.map(({ id }) => AUTH.OAUTH.CLIENTS[id].callbackPath),
  oauthCallbackUrls: AUTH.OAUTH.PROVIDERS.map(({ id }) => `https://<host>${AUTH.OAUTH.CLIENTS[id].callbackPath}`),
  oauthClientIdVariables: AUTH.OAUTH.PROVIDERS.map(({ id }) => AUTH.OAUTH.CLIENTS[id].clientIdVariable),
  oauthProviderIds: AUTH.OAUTH.PROVIDERS.map(({ id }) => id),
  passwordMaxLength: AUTH.LIMITS.passwordMaxLength,
  passwordMinLength: AUTH.LIMITS.passwordMinLength,
  resendCooldownSeconds: VERIFICATION.RESEND.COOLDOWN_SECONDS,
  sessionAbsoluteDays: SESSION.LIFETIME.ABSOLUTE_SECONDS / TIME.SECONDS_PER_DAY,
  sessionCookieCacheSeconds: AUTH.SESSION.COOKIE_CACHE_SECONDS,
  sessionFreshHours: SESSION.LIFETIME.FRESH_SECONDS / TIME.SECONDS_PER_HOUR,
  sessionIdleDays: SESSION.LIFETIME.IDLE_SECONDS / TIME.SECONDS_PER_DAY,
  sessionRefreshHours: SESSION.LIFETIME.REFRESH_SECONDS / TIME.SECONDS_PER_HOUR,
  sessionStaleTimeMinutes: SESSION.STALE_TIME_MS / TIME.MILLISECONDS_PER_MINUTE,
  socialSignInPath: AUTH.SOCIAL_SIGN_IN_PATH,
  twoFactorCodeLength: AUTH.LIMITS.twoFactorCodeLength,
  uncheckedStatements: uncheckedStatements({ checked: moduleTables.checkedPermissions, statements: APP_STATEMENTS }),
  verificationPollSeconds: VERIFICATION.POLL_MS / TIME.MILLISECONDS_PER_SECOND,
}
